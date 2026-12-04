import { describe, expect, it } from 'vitest'

import { scopeFilter } from '@/governance/access'
import {
  addedPagesOutsideScope,
  assignedIds,
  isAssigned,
  PAGE_COLLECTIONS,
  pageKey,
  pageKeysOf,
  pageOptions,
  pagesValue,
  rowsOfOffices,
  withoutPage,
  withPage,
  type PageRow,
} from '@/governance/assignedPages'
import { checkDelete, evaluateSave, type RecordState, type SaveInput } from '@/governance/policy'
import { actorFromUser, type Actor } from '@/governance/roles'

const NOW = '2026-12-03T10:00:00.000Z'

describe('reading the pages of an account', () => {
  it('reads ids and populated records, and drops everything else', () => {
    expect(
      pageKeysOf([
        { relationTo: 'departments', value: 12 },
        { relationTo: 'programmes', value: { id: 7, name: 'BS CS' } },
        { relationTo: 'notices', value: '5' },
        { relationTo: 'departments', value: 12 }, // twice
        { relationTo: 'users', value: 1 }, // not a page type
        { relationTo: 'offices', value: null },
        { relationTo: 'offices', value: '  ' },
        { relationTo: 'offices' },
        'departments:3',
        null,
      ]),
    ).toEqual(['departments:12', 'programmes:7', 'notices:5'])
    for (const bad of [undefined, null, 'x', 5, {}]) expect(pageKeysOf(bad), String(bad)).toEqual([])
  })

  it('names nine page types and stores them back as relationship rows', () => {
    expect(PAGE_COLLECTIONS).toHaveLength(9)
    expect(pagesValue(['departments:12', 'notices:5', 'users:1', 'events:'])).toEqual([
      { relationTo: 'departments', value: '12' },
      { relationTo: 'notices', value: '5' },
    ])
  })

  it('finds the ids of one type, and whether a record is one of the pages', () => {
    const keys = ['departments:12', 'departments:13', 'programmes:12']
    expect(assignedIds(keys, 'departments')).toEqual(['12', '13'])
    expect(assignedIds(keys, 'notices')).toEqual([])
    expect(assignedIds(undefined, 'departments')).toEqual([])
    expect(isAssigned(keys, { collection: 'departments', id: 12 })).toBe(true)
    expect(isAssigned(keys, { collection: 'departments', id: '13' })).toBe(true)
    // the same id in another type is another page
    expect(isAssigned(keys, { collection: 'notices', id: 12 })).toBe(false)
    expect(isAssigned(keys, { collection: 'departments', id: null })).toBe(false)
    expect(isAssigned(keys, undefined)).toBe(false)
    expect(isAssigned(undefined, { collection: 'departments', id: 12 })).toBe(false)
  })
})

describe('the dropdown of pages', () => {
  const rows: PageRow[] = [
    { collection: 'notices', id: 1, title: 'Fee notice' },
    { collection: 'departments', id: 12, title: 'Department of Physics' },
    { collection: 'departments', id: 13, title: 'Department of Chemistry' },
    { collection: 'departments', id: 2, title: '' }, // no title yet
    { collection: 'programmes', id: 7, title: 'BS Physics' },
  ]

  it('groups by type in a fixed order, alphabetical inside, and leaves out untitled pages', () => {
    expect(pageOptions(rows, [])).toEqual([
      { key: 'departments:13', title: 'Department of Chemistry', group: 'Departments' },
      { key: 'departments:12', title: 'Department of Physics', group: 'Departments' },
      { key: 'programmes:7', title: 'BS Physics', group: 'Programmes' },
      { key: 'notices:1', title: 'Fee notice', group: 'Notices' },
    ])
  })

  it('does not offer a page twice, and adds and removes without duplicates', () => {
    expect(pageOptions(rows, ['departments:12']).map((o) => o.key)).not.toContain('departments:12')
    expect(withPage(['a:1'], 'b:2')).toEqual(['a:1', 'b:2'])
    expect(withPage(['a:1'], 'a:1')).toEqual(['a:1'])
    expect(withoutPage(['a:1', 'b:2'], 'a:1')).toEqual(['b:2'])
    expect(pageKey('departments', 12)).toBe('departments:12')
  })
})

describe('what an assigned contributor can read', () => {
  const given = actorFromUser({
    id: 7,
    role: 'contributor',
    pages: [
      { relationTo: 'departments', value: 12 },
      { relationTo: 'departments', value: 13 },
      { relationTo: 'notices', value: 5 },
    ],
  })

  it('reads what they created and the assigned pages of that collection only', () => {
    expect(scopeFilter(given, '', 'departments')).toEqual({
      or: [{ 'governance.createdBy': { equals: 7 } }, { id: { in: [12, 13] } }],
    })
    expect(scopeFilter(given, '', 'notices')).toEqual({
      or: [{ 'governance.createdBy': { equals: 7 } }, { id: { in: [5] } }],
    })
  })

  it('names the parent, not the id, in the versions table', () => {
    expect(scopeFilter(given, 'version.', 'departments', true)).toEqual({
      or: [{ 'version.governance.createdBy': { equals: 7 } }, { parent: { in: [12, 13] } }],
    })
  })

  it('a collection with nothing assigned, or one that is not named, shows only their own drafts', () => {
    const own = { 'governance.createdBy': { equals: 7 } }
    expect(scopeFilter(given, '', 'programmes')).toEqual(own)
    expect(scopeFilter(given, '')).toEqual(own)
    expect(scopeFilter(actorFromUser({ id: 7, role: 'contributor' }), '', 'departments')).toEqual(own)
  })

  it('gives no one else a page by assignment', () => {
    const editor = actorFromUser({
      id: 8,
      role: 'editor',
      offices: ['registrar'],
      pages: [{ relationTo: 'departments', value: 12 }],
    })
    expect(scopeFilter(editor, '', 'departments')).toEqual({
      'governance.ownerOffice': { in: ['registrar'] },
    })
  })
})

describe('what an assigned contributor can save', () => {
  const contributor = actorFromUser({
    id: 7,
    role: 'contributor',
    pages: [{ relationTo: 'departments', value: 12 }],
  })
  const plain: Actor = actorFromUser({ id: 7, role: 'contributor' })
  const mine = { collection: 'departments', id: 12 }
  const other = { collection: 'departments', id: 99 }

  const rec = (o: Partial<RecordState> = {}): RecordState => ({
    status: 'draft',
    verification: 'unverified',
    risk: 'standard',
    ownerOffice: 'physics',
    source: 'https://example.invalid/source',
    reviewDueAt: null,
    expireAt: null,
    pinned: false,
    createdBy: 99, // someone else wrote it
    target: mine,
    ...o,
  })
  const save = (o: Partial<SaveInput> & Pick<SaveInput, 'actor'>) =>
    evaluateSave({
      operation: 'update',
      publishing: false,
      prev: rec(),
      next: rec(),
      contentChanged: true,
      now: NOW,
      ...o,
    })

  it('edits a draft of an assigned page they did not create', () => {
    expect(save({ actor: contributor })).toMatchObject({ ok: true, values: { status: 'draft' } })
    expect(save({ actor: plain })).toMatchObject({ ok: false, code: 'NOT_YOUR_DRAFT' })
  })

  it('saves a draft revision of an assigned page that is live, which stays a draft', () => {
    const live = rec({ status: 'published', verification: 'verified' })
    const out = save({ actor: contributor, prev: live, next: live })
    expect(out).toMatchObject({ ok: true, values: { status: 'draft', verification: 'unverified' } })
  })

  it('cannot touch a page that is not assigned, whatever its state', () => {
    for (const status of ['draft', 'in_review', 'approved', 'published', 'archived'] as const) {
      const r = rec({ status, target: other })
      expect(save({ actor: contributor, prev: r, next: r }), status).toMatchObject({
        ok: false,
        code: 'NOT_YOUR_DRAFT',
      })
    }
  })

  it('cannot send for review, approve, verify, publish, take offline or lower the risk', () => {
    const r = rec()
    expect(save({ actor: contributor, prev: r, next: rec({ status: 'in_review' }) })).toMatchObject({
      ok: false,
      code: 'TRANSITION_FORBIDDEN',
    })
    expect(save({ actor: contributor, prev: r, next: rec({ status: 'approved' }) })).toMatchObject({
      ok: false,
      code: 'TRANSITION_FORBIDDEN',
    })
    expect(
      save({ actor: contributor, prev: r, next: rec({ verification: 'verified' }) }),
    ).toMatchObject({ ok: false, code: 'VERIFY_FORBIDDEN' })
    expect(
      save({ actor: contributor, prev: r, next: rec({ status: 'published' }), publishing: true }),
    ).toMatchObject({ ok: false })
    const live = rec({ status: 'published', verification: 'verified' })
    expect(
      save({ actor: contributor, prev: live, next: live, unpublishing: true, contentChanged: false }),
    ).toMatchObject({ ok: false, code: 'UNPUBLISH_FORBIDDEN' })
    const high = rec({ risk: 'high_impact' })
    expect(
      save({ actor: contributor, prev: high, next: rec({ risk: 'standard' }) }),
    ).toMatchObject({ ok: false, code: 'RISK_LOWER_FORBIDDEN' })
  })

  it('cannot delete an assigned page they did not create', () => {
    expect(
      checkDelete(contributor, { ...rec(), createdBy: 99 }, false),
    ).toMatchObject({ code: 'NOT_YOUR_DRAFT' })
  })
})

describe('pages a head of department may give (slice 3bf)', () => {
  const scope = ['Computer and Software Technology (DCST)']
  const offices = {
    'departments:1': 'computer and software technology (dcst)',
    'programmes:2': 'computer and software technology (dcst)',
    'programmes:3': 'physics',
    'notices:4': undefined,
  }

  it('accepts newly added pages of the head’s own office, in any case or spacing', () => {
    expect(addedPagesOutsideScope([], ['departments:1', 'programmes:2'], offices, scope)).toEqual([])
    expect(addedPagesOutsideScope([], ['programmes:2'], { 'programmes:2': '  Computer  and Software Technology (DCST) ' }, scope)).toEqual([])
  })

  it('returns a newly added page of another office, and one whose office is unknown', () => {
    expect(addedPagesOutsideScope([], ['programmes:2', 'programmes:3'], offices, scope)).toEqual(['programmes:3'])
    expect(addedPagesOutsideScope([], ['notices:4', 'programmes:9'], offices, scope)).toEqual(['notices:4', 'programmes:9'])
  })

  it('does not check pages that were already given, so a head can save without losing them', () => {
    expect(addedPagesOutsideScope(['programmes:3'], ['programmes:3', 'departments:1'], offices, scope)).toEqual([])
  })

  it('lets a head remove pages, including ones that are not theirs', () => {
    expect(addedPagesOutsideScope(['programmes:3', 'departments:1'], ['departments:1'], offices, scope)).toEqual([])
  })

  it('cuts the picker rows to the head’s offices, and leaves them all for no limit', () => {
    const rows = [
      { collection: 'departments' as const, id: 1, title: 'DCST', office: 'computer and software technology (dcst)' },
      { collection: 'programmes' as const, id: 3, title: 'BS Physics', office: 'physics' },
      { collection: 'notices' as const, id: 4, title: 'Notice' },
    ]
    expect(rowsOfOffices(rows, scope).map((r) => r.id)).toEqual([1])
    expect(rowsOfOffices(rows, null)).toHaveLength(3)
    expect(rowsOfOffices(rows, [])).toEqual([])
  })
})

describe('real names before Sample ones in the page picker (slice 3bh)', () => {
  const row = (collection: 'departments' | 'notices', id: number, title: string) => ({ collection, id, title })
  it('leaves Sample pages out of a kind that has a real page, and keeps them in a kind that has none', () => {
    const rows = [
      row('departments', 1, 'Sample Department of Physics'),
      row('departments', 2, 'Physics'),
      row('notices', 3, 'Sample notice one'),
      row('notices', 4, 'Sample notice two'),
    ]
    expect(pageOptions(rows, []).map((o) => o.title)).toEqual(['Physics', 'Sample notice one', 'Sample notice two'])
  })
})
