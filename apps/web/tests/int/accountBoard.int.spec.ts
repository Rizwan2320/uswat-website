// @vitest-environment node
/**
 * Slice 3av: the accounts board (who holds which page) and a coordinator's office following their programme.
 * Same setup as roleBoards.int.spec.ts.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}))

import type { User } from '../../src/payload-types'
import { loadCoordinatorRoster, loadHeadRoster } from '../../src/governance/accountBoard'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

let payload: Payload
let admin: User, hod: User, otherHead: User, siteManager: User, contributor: User
let dept: { id: number; name: string }, otherDept: { id: number; name: string }
let se: { id: number }, ai: { id: number }, otherProg: { id: number }
const office = uniq('dcst office')
const otherOffice = uniq('maths office')
const gov = { source: 'https://e.test/s' }

const mk = <T extends object>(collection: 'departments' | 'programmes', data: object) =>
  payload.create({ collection, draft: true, data: data as never, ...as(admin) }) as unknown as Promise<
    T & { id: number }
  >
const asUser = (u: User) => ({ ...u, collection: 'users' }) as never
const newAccount = (by: User, data: Record<string, unknown>) =>
  payload.create({
    collection: 'users',
    data: { email: `${uniq('acct')}@example.test`, password: 'Passw0rd!long', name: uniq('Person'), ...data } as never,
    ...as(by),
  }) as unknown as Promise<User>

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  hod = await makeUser(payload, 'approver', [office])
  otherHead = await makeUser(payload, 'approver', [otherOffice])
  siteManager = await makeUser(payload, 'siteManager', [office])
  contributor = await makeUser(payload, 'contributor', [office])
  dept = await mk('departments', { name: uniq('Dept A'), governance: { ownerOffice: office, ...gov } })
  otherDept = await mk('departments', { name: uniq('Dept B'), governance: { ownerOffice: otherOffice, ...gov } })
  se = await mk('programmes', { name: uniq('BS A1'), department: dept.id, governance: gov })
  ai = await mk('programmes', { name: uniq('BS A2'), department: dept.id, governance: gov })
  otherProg = await mk('programmes', { name: uniq('BS B1'), department: otherDept.id, governance: gov })
})

describe('a coordinator’s office follows their programme (slice 3av)', () => {
  it('a head creates a coordinator with a programme and no office: the office is the department’s', async () => {
    const c = await newAccount(hod, { role: 'editor', programmes: [se.id] })
    expect(c.role).toBe('editor')
    expect(c.offices).toEqual([office.toLowerCase()])
    expect(c.programmes).toHaveLength(1)
  })

  it('the platform admin can create a coordinator with no office and still gets the department’s', async () => {
    const c = await newAccount(admin, { role: 'editor', offices: [], programmes: [otherProg.id] })
    expect(c.offices).toEqual([otherOffice.toLowerCase()])
  })

  it('only adds: an office the person already has stays', async () => {
    const c = await newAccount(admin, { role: 'editor', offices: ['Registrar'], programmes: [ai.id] })
    expect(c.offices).toEqual(['registrar', office.toLowerCase()])
  })

  it('a head still cannot give a coordinator another department’s programme', async () => {
    await expect(newAccount(hod, { role: 'editor', programmes: [otherProg.id] })).rejects.toMatchObject({
      status: 403,
    })
  })

  it('a head still cannot make a head: a role other than Editor or Contributor is refused', async () => {
    await expect(newAccount(hod, { role: 'approver', programmes: [se.id] })).rejects.toMatchObject({ status: 403 })
  })

  it('a person who is not an Editor keeps their offices as given', async () => {
    const h = await newAccount(admin, { role: 'approver', offices: [office] })
    expect(h.offices).toEqual([office.toLowerCase()])
  })
})

describe('the platform admin’s board of heads (slice 3av)', () => {
  it('lists a department with its head, how many programmes and how many coordinators', async () => {
    const rows = await loadHeadRoster(payload, asUser(admin))
    const row = rows.find((r) => r.departmentId === dept.id)!
    expect(row.name).toBe(dept.name)
    expect(row.heads.map((h) => h.email)).toContain(hod.email)
    expect(row.programmes).toBe(2)
    expect(row.coordinators).toBeGreaterThanOrEqual(2)
    expect(row.createHref).toBe(`/admin/collections/users/create?for=head:${dept.id}`)
    expect(row.published).toBe(false)
  })

  it('shows a department nobody leads as having no head', async () => {
    const lonely = await mk<{ name: string }>('departments', {
      name: uniq('Dept lonely'),
      governance: { ownerOffice: uniq('nobody office'), ...gov },
    })
    const row = (await loadHeadRoster(payload, asUser(admin))).find((r) => r.departmentId === lonely.id)!
    expect(row.heads).toEqual([])
    expect(row.coordinators).toBe(0)
  })

  it('does not put a head of another department on this department', async () => {
    const rows = await loadHeadRoster(payload, asUser(admin))
    expect(rows.find((r) => r.departmentId === dept.id)!.heads.map((h) => h.email)).not.toContain(otherHead.email)
    expect(rows.find((r) => r.departmentId === otherDept.id)!.heads.map((h) => h.email)).toContain(otherHead.email)
  })

  it('is for the platform admin only', async () => {
    for (const u of [hod, siteManager, contributor, otherHead])
      expect(await loadHeadRoster(payload, asUser(u)), u.role as string).toEqual([])
  })
})

describe('a head’s board of coordinators (slice 3av)', () => {
  it('lists each programme of their department with its coordinator, or none', async () => {
    const lone = await mk<{ name: string }>('programmes', { name: uniq('BS A3'), department: dept.id, governance: gov })
    const rows = await loadCoordinatorRoster(payload, asUser(hod))
    const byId = new Map(rows.map((r) => [r.programmeId, r]))
    expect(byId.get(se.id)!.coordinators).toHaveLength(1)
    expect(byId.get(ai.id)!.coordinators).toHaveLength(1)
    expect(byId.get(lone.id)!.coordinators).toEqual([])
    expect(byId.get(se.id)!.departmentName).toBe(dept.name)
    expect(byId.get(se.id)!.createHref).toBe(`/admin/collections/users/create?for=coordinator:${se.id}`)
  })

  it('never lists another department’s programme', async () => {
    const ids = (await loadCoordinatorRoster(payload, asUser(hod))).map((r) => r.programmeId)
    expect(ids).not.toContain(otherProg.id)
    const theirs = (await loadCoordinatorRoster(payload, asUser(otherHead))).map((r) => r.programmeId)
    expect(theirs).toEqual([otherProg.id])
  })

  it('gives a person with no right to it an empty list', async () => {
    for (const u of [siteManager, contributor])
      expect(await loadCoordinatorRoster(payload, asUser(u)), u.role as string).toEqual([])
  })

  it('gives the platform admin every programme, not only their own', async () => {
    const ids = (await loadCoordinatorRoster(payload, asUser(admin))).map((r) => r.programmeId)
    expect(ids).toEqual(expect.arrayContaining([se.id, ai.id, otherProg.id]))
  })
})
