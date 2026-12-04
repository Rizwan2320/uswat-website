// @vitest-environment node
/**
 * The draft records for the built pages (slice 3be), on a real database. Needs a local PostgreSQL.
 * Uses its own small catalogue with slugs no other test uses; the full list is checked in the unit test.
 */
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { applyBuiltPages, contentCounts } from '../../scripts/seed-built-pages'
import { applyOfficeContent, applyPageContent } from '../../scripts/seed-page-content'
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

describe('seed built pages: the sections', () => {
  // The profile for this slug is the real one, so the test makes the record only when the database has none and
  // removes only what it made.
  let made = false
  beforeAll(async () => {
    if (!(await find('departments', 'dcst'))) {
      await applyBuiltPages(payload, { pages: { departments: [{ slug: 'dcst', name: 'Department of Computer and Software Technologies' }], programmes: [], offices: [] } })
      made = true
    }
  }, 60_000)
  afterAll(async () => {
    const doc = made ? await find('departments', 'dcst') : undefined
    if (doc) await payload.delete({ collection: 'departments', id: doc.id as number, overrideAccess: true })
  })

  it('fills the empty sections from the profile as drafts, then leaves them alone', async () => {
    const first = await applyPageContent(payload, { only: 'dcst' })
    if (made) expect(first['departments/dcst']).toMatch(/^draft: filled .*intro/)
    const dept = await find('departments', 'dcst')
    expect(dept?._status).toBe('draft')
    const content = dept?.pageContent as Record<string, unknown>
    expect(String(content.intro ?? '').length).toBeGreaterThan(0)
    // An editor's change survives a second run, which finds every section filled.
    await payload.update({ collection: 'departments', id: dept?.id as number, data: { pageContent: { ...content, tagline: 'Edited by a person' } } as never, draft: true, locale: 'en', context: { disableRevalidate: true }, overrideAccess: true })
    const second = await applyPageContent(payload, { only: 'dcst' })
    expect(second['departments/dcst']).toBe('already filled')
    expect(((await find('departments', 'dcst'))?.pageContent as Record<string, unknown>).tagline).toBe('Edited by a person')
  }, 60_000)

  it('counts the report instead of listing every page', () => {
    expect(contentCounts({ a: 'draft: filled x', b: 'already filled', c: 'already filled', d: 'no record' })).toEqual({ filled: 1, 'already filled': 2, 'no record': 1 })
  })
})

describe('seed built pages: the office fields', () => {
  // Same rule as above: the record is made only when the database has none, and only that is removed.
  let made = false
  beforeAll(async () => {
    if (!(await find('offices', 'treasurer-office'))) {
      await applyBuiltPages(payload, { pages: { departments: [], programmes: [], offices: [{ slug: 'treasurer-office', name: 'Treasurer Office', group: 'Directorates', ownerOffice: 'treasurer office' }] } })
      made = true
    }
  }, 60_000)
  afterAll(async () => {
    const doc = made ? await find('offices', 'treasurer-office') : undefined
    if (doc) await payload.delete({ collection: 'offices', id: doc.id as number, overrideAccess: true })
  })

  it('fills the phones and e-mails from the profile as a draft, then leaves an edit alone', async () => {
    const first = await applyOfficeContent(payload, { only: 'treasurer-office' })
    if (made) expect(first['offices/treasurer-office']).toMatch(/^draft: filled .*phones/)
    const office = await find('offices', 'treasurer-office')
    expect(office?._status).toBe('draft')
    expect((office?.phones as unknown[]).length).toBeGreaterThan(0)
    expect((office?.emails as unknown[]).length).toBeGreaterThan(0)
    await payload.update({ collection: 'offices', id: office?.id as number, data: { phones: [{ number: 'Edited by a person' }] } as never, draft: true, locale: 'en', context: { disableRevalidate: true }, overrideAccess: true })
    expect((await applyOfficeContent(payload, { only: 'treasurer-office' }))['offices/treasurer-office']).toBe('already filled')
    expect(((await find('offices', 'treasurer-office'))?.phones as { number: string }[])[0].number).toBe('Edited by a person')
  }, 60_000)
})
