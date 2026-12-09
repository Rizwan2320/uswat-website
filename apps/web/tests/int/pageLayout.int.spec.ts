// @vitest-environment node
/**
 * The order of the sections on a department page and a programme page (ADR-0041): the head saves it on their department, the
 * coordinator on their programme, nobody else can, it reads back in order, and the dashboard says how it reads. Real Postgres.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import { loadBoard } from '../../src/governance/roleBoards'
import { toDepartmentLayout, toProgrammeLayout } from '../../src/site/academics/pageLayout'
import type { User } from '../../src/payload-types'
import { as, getTestPayload, makeUser, refusal, uniq } from '../helpers/governance'

let payload: Payload
let admin: User, hod: User, otherHead: User, coordinator: User, contributor: User
let dept: { id: number }, prog: { id: number }
const office = uniq('layout office')
const otherOffice = uniq('layout other office')
const gov = { source: 'https://e.test/s' }

const built = (band: string) => ({ blockType: 'builtIn', band })
const text = { blockType: 'textBand', heading: 'Open day', body: 'Come and see us.', tone: 'light' }

const mk = (collection: 'departments' | 'programmes', data: object) =>
  payload.create({ collection, draft: true, data: data as never, ...as(admin) }) as unknown as Promise<{ id: number }>
const saveDept = (who: User, bands: unknown[]) =>
  payload.update({ collection: 'departments', id: dept.id, draft: true, data: { layout: { bands } } as never, ...as(who) })
const saveProg = (who: User, bands: unknown[]) =>
  payload.update({ collection: 'programmes', id: prog.id, draft: true, data: { layout: { bands } } as never, ...as(who) })
const readDept = async () => toDepartmentLayout(await payload.findByID({ collection: 'departments', id: dept.id, draft: true, depth: 1, overrideAccess: true }))
const readProg = async () => toProgrammeLayout(await payload.findByID({ collection: 'programmes', id: prog.id, draft: true, depth: 1, overrideAccess: true }))
const names = (l: { kind: string; band?: string }[] | null) => (l ?? []).map((b) => (b.kind === 'builtIn' ? b.band : b.kind))

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  hod = await makeUser(payload, 'approver', [office])
  otherHead = await makeUser(payload, 'approver', [otherOffice])
  contributor = await makeUser(payload, 'contributor', [office])
  dept = await mk('departments', { name: uniq('Layout dept'), governance: { ownerOffice: office, ...gov } })
  prog = await mk('programmes', { name: uniq('BS Layout'), department: dept.id, governance: gov })
  coordinator = (await payload.create({
    collection: 'users',
    data: { email: `${uniq('coord')}@example.test`, password: 'Passw0rd!long', name: uniq('Coordinator'), role: 'editor', programmes: [prog.id] } as never,
    ...as(hod),
  })) as unknown as User
})

describe('a head saves the order of the sections of their department page', () => {
  it('reads back in the saved order, with a section of their own among the built-in ones', async () => {
    expect(await readDept()).toBeNull() // nothing saved: the standard page
    await saveDept(hod, [built('contact'), text, built('overview'), built('programmes')])
    expect(names(await readDept())).toEqual(['contact', 'text', 'overview', 'programmes'])
  })

  it('the next save replaces the list, and an empty list is the standard page again', async () => {
    await saveDept(hod, [built('faq'), built('overview')])
    expect(names(await readDept())).toEqual(['faq', 'overview'])
    await saveDept(hod, [])
    expect(await readDept()).toBeNull()
  })

  it('a section name that belongs to a programme page cannot be saved on a department page', async () => {
    await saveDept(hod, [built('overview')])
    await expect(saveDept(hod, [built('overview'), built('curriculum')])).rejects.toBeTruthy()
    expect(names(await readDept())).toEqual(['overview'])
    await saveDept(hod, [])
  })

  it('another department’s head cannot save it', async () => {
    expect(await refusal(() => saveDept(otherHead, [built('overview')]))).not.toBeNull()
  })
})

describe('a coordinator saves the order of the sections of their programme page', () => {
  it('reads back in the saved order', async () => {
    await saveProg(coordinator, [built('admission'), built('overview'), text])
    expect(names(await readProg())).toEqual(['admission', 'overview', 'text'])
  })

  it('a person with no hand in the page cannot save it', async () => {
    expect(await refusal(() => saveProg(contributor, [built('overview')]))).not.toBeNull()
    expect(await refusal(() => saveProg(otherHead, [built('overview')]))).not.toBeNull()
  })
})

describe('the dashboard says how the order reads', () => {
  it('Standard order with no list, and the number of sections with one', async () => {
    await saveProg(coordinator, [])
    const empty = await loadBoard(payload, as(coordinator).user as never)
    expect(empty.find((b) => b.id === prog.id)?.layoutNote).toBe('Standard order')
    await saveProg(coordinator, [built('overview'), built('faq'), text])
    const board = await loadBoard(payload, as(coordinator).user as never)
    const mine = board.find((b) => b.id === prog.id)
    expect(mine?.layoutNote).toBe('Your own order: 3 sections')
    expect(mine?.layoutHref).toMatch(new RegExp(`/collections/programmes/${prog.id}#field-layout$`))
  })
})
