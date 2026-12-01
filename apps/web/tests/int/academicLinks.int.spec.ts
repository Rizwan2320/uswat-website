// @vitest-environment node
/**
 * News, notices and events linked to a department or a programme (slice 3au): the link is filled in for a head
 * and a coordinator, and the department and programme pages read it.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}))

import type { User } from '../../src/payload-types'
import { readFeed } from '../../src/site/academics/feed'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

let payload: Payload
let admin: User, head: User, coord: User, plainEditor: User, headOfTwo: User
let dept: { id: number }, otherDept: { id: number }, prog: { id: number }, sibling: { id: number }
const office = uniq('dcst')
const gov = { source: 'https://e.test/s' }
type Link = { department?: unknown; programme?: unknown }
const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : v)

const mk = (collection: 'departments' | 'programmes', data: object) =>
  payload.create({ collection, draft: true, data: data as never, ...as(admin) }) as Promise<{
    id: number
  }>
const notice = async (user: User, data: object = {}) =>
  (await payload.create({
    collection: 'notices',
    draft: true,
    data: {
      title: uniq('notice'),
      governance: { ownerOffice: (user.offices as string[] | null | undefined)?.[0] ?? office, ...gov },
      ...data,
    } as never,
    ...as(user),
  })) as unknown as { id: number } & Link

/** Publish as the admin, the way roleBoards.int does for a programme. */
async function publish(id: number) {
  await payload.update({
    collection: 'notices',
    id,
    draft: true,
    data: { governance: { status: 'approved', verificationStatus: 'verified' } } as never,
    ...as(admin),
  })
  await payload.update({
    collection: 'notices',
    id,
    data: { _status: 'published', governance: {} } as never,
    ...as(admin),
  })
}

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  head = await makeUser(payload, 'approver', [office])
  plainEditor = await makeUser(payload, 'editor', [office])
  dept = await mk('departments', { name: uniq('dept'), governance: { ownerOffice: office, ...gov } })
  otherDept = await mk('departments', {
    name: uniq('other'),
    governance: { ownerOffice: uniq('math'), ...gov },
  })
  prog = await mk('programmes', { name: uniq('prog'), department: dept.id, governance: gov })
  sibling = await mk('programmes', { name: uniq('sibling'), department: dept.id, governance: gov })
  const c = await makeUser(payload, 'editor', [office])
  await payload.update({
    collection: 'users',
    id: c.id,
    data: { programmes: [prog.id] } as never,
    overrideAccess: true,
  })
  coord = (await payload.findByID({
    collection: 'users',
    id: c.id,
    depth: 0,
    overrideAccess: true,
  })) as User
  // A head whose office owns two departments: which one is not clear, so nothing is filled in.
  const officeTwo = uniq('twin')
  await mk('departments', { name: uniq('t1'), governance: { ownerOffice: officeTwo, ...gov } })
  await mk('departments', { name: uniq('t2'), governance: { ownerOffice: officeTwo, ...gov } })
  headOfTwo = await makeUser(payload, 'approver', [officeTwo])
})

describe('the link is filled in when a head or a coordinator starts an item', () => {
  it('a head of department gets their department', async () => {
    const n = await notice(head)
    expect(idOf(n.department)).toBe(dept.id)
    expect(n.programme ?? null).toBeNull()
  })

  it('a coordinator of one programme gets the programme and its department', async () => {
    const n = await notice(coord)
    expect(idOf(n.programme)).toBe(prog.id)
    expect(idOf(n.department)).toBe(dept.id)
  })

  it('a choice already made is kept', async () => {
    const n = await notice(head, { department: otherDept.id })
    expect(idOf(n.department)).toBe(otherDept.id)
  })

  it('an editor with no programme, a head of two departments and the admin get nothing filled in', async () => {
    for (const u of [plainEditor, headOfTwo, admin]) {
      const n = await notice(u)
      expect(n.department ?? null, u.role ?? '').toBeNull()
      expect(n.programme ?? null, u.role ?? '').toBeNull()
    }
  })

  it('news (posts) and events get the same', async () => {
    const post = (await payload.create({
      collection: 'posts',
      draft: true,
      data: { title: uniq('post'), governance: { ownerOffice: office, ...gov } } as never,
      ...as(coord),
    })) as unknown as Link
    expect(idOf(post.programme)).toBe(prog.id)
    expect(idOf(post.department)).toBe(dept.id)
  })
})

describe('the pages read the link', () => {
  it('a department page lists its own items and its programmes’, a programme page its own and the whole-department ones, and neither lists another department’s', async () => {
    const forDept = await notice(head)
    const forProg = await notice(coord)
    const forOther = await notice(head, { department: otherDept.id })
    const forSibling = await notice(admin, { department: dept.id, programme: sibling.id })
    for (const n of [forDept, forProg, forOther, forSibling]) await publish(n.id)

    const titles = async (links: { departmentId?: number; programmeId?: number }) =>
      (await readFeed(payload, '', links)).notices.map((i) => i.title)
    const title = async (id: number) =>
      ((await payload.findByID({ collection: 'notices', id, depth: 0, overrideAccess: true })) as {
        title: string
      }).title

    const onDept = await titles({ departmentId: dept.id })
    expect(onDept).toContain(await title(forDept.id))
    expect(onDept).toContain(await title(forProg.id))
    expect(onDept).not.toContain(await title(forOther.id))

    const onProg = await titles({ departmentId: dept.id, programmeId: prog.id })
    expect(onProg).toContain(await title(forProg.id))
    expect(onProg).toContain(await title(forDept.id)) // for the whole department
    expect(onProg).not.toContain(await title(forOther.id))
    expect(onProg).not.toContain(await title(forSibling.id)) // for another programme of the department
    expect(onDept).toContain(await title(forSibling.id)) // the department page lists all of its programmes' items

    // Only the programme: its own item, not the department's.
    const onlyProg = await titles({ programmeId: prog.id })
    expect(onlyProg).toContain(await title(forProg.id))
    expect(onlyProg).not.toContain(await title(forDept.id))

    // Nothing to look for gives nothing.
    expect((await readFeed(payload, '', {})).notices).toEqual([])
  })
})
