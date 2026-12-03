// @vitest-environment node
/**
 * The draft records for the built pages (slice 3be), on a real database. Needs a local PostgreSQL.
 * Uses its own small catalogue with slugs no other test uses; the full list is checked in the unit test.
 */
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { applyBuiltPages } from '../../scripts/seed-built-pages'
import type { BuiltPages } from '../../src/site/builtPages'
import { getTestPayload } from '../helpers/governance'

const pages: BuiltPages = {
  departments: [{ slug: 'zz-built-dept', name: 'ZZ Built Test Department' }],
  programmes: [{ slug: 'zz-built-prog', name: 'ZZ Built Test Programme', department: 'zz-built-dept' }],
  offices: [{ slug: 'zz-built-office', name: 'ZZ Built Test Office', group: 'Test group', ownerOffice: 'zz built' }],
}
let payload: Payload

const find = async (collection: 'departments' | 'programmes' | 'offices', slug: string) =>
  (
    await payload.find({ collection, where: { slug: { equals: slug } }, draft: true, limit: 1, depth: 0, locale: 'en', overrideAccess: true })
  ).docs[0] as unknown as Record<string, unknown> | undefined

const clean = async () => {
  for (const [collection, slug] of [['programmes', 'zz-built-prog'], ['departments', 'zz-built-dept'], ['offices', 'zz-built-office']] as const) {
    const doc = await find(collection, slug)
    if (doc) await payload.delete({ collection, id: doc.id as number, overrideAccess: true })
  }
}

beforeAll(async () => {
  payload = await getTestPayload()
  await clean()
}, 60_000)
afterAll(clean)

describe('seed built pages', () => {
  it('writes nothing on a dry run, but counts what it would create', async () => {
    const r = await applyBuiltPages(payload, { dry: true, pages })
    expect(r.created).toEqual({ departments: 1, programmes: 1, offices: 1 })
    expect(await find('departments', 'zz-built-dept')).toBeUndefined()
  })

  it('creates drafts only, with the department link and the owner offices', async () => {
    const r = await applyBuiltPages(payload, { pages })
    expect(r.created).toEqual({ departments: 1, programmes: 1, offices: 1 })
    const dept = await find('departments', 'zz-built-dept')
    const prog = await find('programmes', 'zz-built-prog')
    const office = await find('offices', 'zz-built-office')
    for (const doc of [dept, prog, office]) expect(doc?._status).toBe('draft')
    expect(prog?.department).toBe(dept?.id)
    expect((dept?.governance as { ownerOffice?: string }).ownerOffice).toBe('zz built test department')
    expect((prog?.governance as { ownerOffice?: string }).ownerOffice).toBe('zz built test department')
    expect((office?.governance as { ownerOffice?: string }).ownerOffice).toBe('zz built')
    expect(dept?.slug).toBe('zz-built-dept')
    // A draft is a record the roster and the pickers can see: it has a latest version row.
    const versions = await payload.findVersions({ collection: 'departments', where: { parent: { equals: dept?.id }, latest: { equals: true } }, limit: 1, depth: 0, overrideAccess: true })
    expect(versions.docs).toHaveLength(1)
  })

  it('creates nothing on a second run and leaves an edited record alone', async () => {
    const dept = await find('departments', 'zz-built-dept')
    await payload.update({ collection: 'departments', id: dept?.id as number, data: { name: 'Edited by a person' }, draft: true, locale: 'en', context: { disableRevalidate: true }, overrideAccess: true })
    const r = await applyBuiltPages(payload, { pages })
    expect(r.created).toEqual({ departments: 0, programmes: 0, offices: 0 })
    expect(r.existing).toEqual({ departments: 1, programmes: 1, offices: 1 })
    expect((await find('departments', 'zz-built-dept'))?.name).toBe('Edited by a person')
  })
})
