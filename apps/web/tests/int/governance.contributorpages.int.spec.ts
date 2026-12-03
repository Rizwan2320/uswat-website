// @vitest-environment node
/**
 * Slice 3bd: a platform admin gives a contributor specific pages. The contributor reads and edits drafts of those
 * pages (and of a live page, as a draft revision), and nothing else; they still cannot publish or delete.
 * Same setup as governance.unpublish.int.spec.ts.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}))

import type { User } from '../../src/payload-types'
import { as, can, getTestPayload, makeUser, refusal, uniq } from '../helpers/governance'

let payload: Payload
let admin: User, head: User, assigned: User, plain: User
let given: { id: number }, notGiven: { id: number }, notice: { id: number }
const office = uniq('physics office')
const gov = { source: 'https://e.test/s' }

const draft = (collection: 'departments' | 'notices', data: object) =>
  payload.create({ collection, draft: true, data: data as never, ...as(admin) }) as unknown as Promise<{
    id: number
  }>

async function publish(collection: 'departments', id: number) {
  const step = (governance: Record<string, unknown>) =>
    payload.update({ collection, id, draft: true, data: { governance } as never, ...as(admin) })
  await step({ status: 'approved', verificationStatus: 'verified' })
  await payload.update({
    collection,
    id,
    data: { _status: 'published', governance: {} } as never,
    ...as(admin),
  })
}

const rename = (user: User, id: number, name: string) => () =>
  payload.update({
    collection: 'departments',
    id,
    draft: true,
    data: { name } as never,
    locale: 'en',
    ...as(user),
  })
const read = (user: User, id: number) => () =>
  payload.findByID({ collection: 'departments', id, draft: true, depth: 0, ...as(user) })

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  head = await makeUser(payload, 'approver', [office])
  given = await draft('departments', { name: uniq('Dept given'), governance: { ownerOffice: office, ...gov } })
  notGiven = await draft('departments', { name: uniq('Dept not given'), governance: { ownerOffice: office, ...gov } })
  notice = await draft('notices', { title: uniq('Notice given'), governance: { ownerOffice: office, ...gov } })
  assigned = (await payload.create({
    collection: 'users',
    data: {
      email: `${uniq('assigned')}@example.test`,
      password: 'Passw0rd!long',
      name: 'Assigned contributor',
      role: 'contributor',
      pages: [
        { relationTo: 'departments', value: given.id },
        { relationTo: 'notices', value: notice.id },
      ],
    } as never,
    ...as(admin),
  })) as User
  plain = await makeUser(payload, 'contributor', [office])
})

describe('giving a contributor pages', () => {
  it('stores the pages, and reads them back as rows of a type and an id', async () => {
    const u = await payload.findByID({ collection: 'users', id: assigned.id, depth: 0, overrideAccess: true })
    expect(u.pages).toEqual([
      { relationTo: 'departments', value: given.id },
      { relationTo: 'notices', value: notice.id },
    ])
  })

  it('only a platform admin can set them: a head’s attempt is dropped', async () => {
    const made = (await payload.create({
      collection: 'users',
      data: {
        email: `${uniq('byhead')}@example.test`,
        password: 'Passw0rd!long',
        name: 'Made by a head',
        role: 'contributor',
        pages: [{ relationTo: 'departments', value: notGiven.id }],
      } as never,
      ...as(head),
    })) as User
    const u = await payload.findByID({ collection: 'users', id: made.id, depth: 0, overrideAccess: true })
    expect(u.pages ?? []).toEqual([])
  })

  it('are kept for a Contributor only: moving the person to another role empties them', async () => {
    const c = (await payload.create({
      collection: 'users',
      data: {
        email: `${uniq('moves')}@example.test`,
        password: 'Passw0rd!long',
        name: 'Moves on',
        role: 'contributor',
        pages: [{ relationTo: 'departments', value: given.id }],
      } as never,
      ...as(admin),
    })) as User
    await payload.update({ collection: 'users', id: c.id, data: { role: 'auditor' } as never, ...as(admin) })
    const u = await payload.findByID({ collection: 'users', id: c.id, depth: 0, overrideAccess: true })
    expect(u.pages ?? []).toEqual([])
  })
})

describe('what the contributor can do with them', () => {
  it('reads the assigned department and notice drafts, and no other', async () => {
    expect(await can(read(assigned, given.id))).toBe(true)
    expect(await can(read(assigned, notGiven.id))).toBe(false)
    expect(await can(read(plain, given.id))).toBe(false)
    const list = await payload.find({
      collection: 'departments',
      draft: true,
      limit: 500,
      depth: 0,
      ...as(assigned),
    })
    const ids = list.docs.map((d) => d.id)
    expect(ids).toContain(given.id)
    expect(ids).not.toContain(notGiven.id)
    expect(
      await can(() =>
        payload.findByID({ collection: 'notices', id: notice.id, draft: true, depth: 0, ...as(assigned) }),
      ),
    ).toBe(true)
  })

  it('edits the assigned draft they did not create, and not an unassigned one', async () => {
    expect(await can(rename(assigned, given.id, 'Renamed by the contributor'))).toBe(true)
    expect(await can(rename(assigned, notGiven.id, 'Not mine'))).toBe(false)
    expect(await can(rename(plain, given.id, 'Not mine either'))).toBe(false)
  })

  it('cannot send it for review, publish it or delete it', async () => {
    expect(
      await can(() =>
        payload.update({
          collection: 'departments',
          id: given.id,
          draft: true,
          data: { governance: { status: 'in_review' } } as never,
          ...as(assigned),
        }),
      ),
    ).toBe(false)
    expect(
      await can(() =>
        payload.update({
          collection: 'departments',
          id: given.id,
          data: { _status: 'published' } as never,
          ...as(assigned),
        }),
      ),
    ).toBe(false)
    expect(
      await can(() => payload.delete({ collection: 'departments', id: given.id, ...as(assigned) })),
    ).toBe(false)
  })

  it('saves a draft revision of the page once it is live, and the live page does not change', async () => {
    await publish('departments', given.id)
    const live = await payload.findByID({
      collection: 'departments',
      id: given.id,
      depth: 0,
      overrideAccess: true,
      locale: 'en',
    })
    expect(live._status).toBe('published')
    expect(await can(rename(assigned, given.id, 'A draft change to a live page'))).toBe(true)
    const after = await payload.findByID({
      collection: 'departments',
      id: given.id,
      depth: 0,
      overrideAccess: true,
      locale: 'en',
    })
    expect(after.name).toBe(live.name)
    // a reviewer is still needed to publish it, and taking it offline is not theirs either
    expect(
      await refusal(() =>
        payload.update({
          collection: 'departments',
          id: given.id,
          data: { _status: 'draft' } as never,
          unpublish: true,
          ...as(assigned),
        } as never),
      ),
    ).not.toBeNull()
  })
})
