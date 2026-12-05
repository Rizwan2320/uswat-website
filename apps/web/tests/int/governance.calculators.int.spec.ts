// @vitest-environment node
/**
 * The `admission-calculators` global (docs/briefs/calculators-editable.md, prediction CALC-ED-a).
 * Real Postgres, access enforced. Who may publish, what must be true to publish, what the public can read,
 * what the calculators use and what is refreshed on a save.
 */
import { revalidatePath, revalidateTag } from 'next/cache'
import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}))

import type { User } from '../../src/payload-types'
import { FEES, MERIT } from '../../src/site/calculators/config'
import { readCalculators } from '../../src/site/calculators/content'
import { as, can, getTestPayload, makeUser, refusal } from '../helpers/governance'

let payload: Payload
let admin: User, manager: User, approver: User, editor: User, contributor: User, auditor: User

const SLUG = 'admission-calculators' as const

const PARTS = [
  { label: 'Matric', weight: 10 },
  { label: 'Intermediate', weight: 40 },
  { label: 'Entry test', weight: 50 },
]
const ROWS = [{ name: 'BS programmes (test numbers)', semesters: 8, admission: 15000, tuition: 25000, other: 4000 }]

const filled = (over: Record<string, unknown> = {}) => ({ meritParts: PARTS, feeRows: ROWS, meritVerified: false, feesVerified: false, ...over })
const official = (over: Record<string, unknown> = {}) =>
  filled({
    meritVerified: true,
    meritSource: 'https://example.invalid/test-rules.pdf',
    meritVerifiedAt: '2026-12-01',
    feesVerified: true,
    feesSource: 'https://example.invalid/test-fees.pdf',
    feesVerifiedAt: '2026-12-02',
    ...over,
  })
const cleared = () => ({ meritParts: [], feeRows: [], meritVerified: false, feesVerified: false, meritSource: '', feesSource: '', meritVerifiedAt: null, feesVerifiedAt: null })

const draft = (u: User, data: Record<string, unknown>) => payload.updateGlobal({ slug: SLUG, data: data as never, draft: true, ...as(u) })
const publish = (u: User, data: Record<string, unknown>) => payload.updateGlobal({ slug: SLUG, data: { ...data, _status: 'published' } as never, ...as(u) })

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  manager = await makeUser(payload, 'siteManager')
  approver = await makeUser(payload, 'approver', ['registrar'])
  editor = await makeUser(payload, 'editor', ['registrar'])
  contributor = await makeUser(payload, 'contributor', ['registrar'])
  auditor = await makeUser(payload, 'auditor')
  await publish(admin, cleared()) // a known starting point: published, empty, so the Sample numbers show
}, 120_000)

beforeEach(() => {
  vi.mocked(revalidateTag).mockClear()
  vi.mocked(revalidatePath).mockClear()
})

describe('who can change it', () => {
  it('an editor saves a draft, even an invalid one, but cannot publish or clear it', async () => {
    const saved = await draft(editor, filled({ meritParts: [{ label: 'Only part', weight: 60 }] }))
    expect(saved._status).toBe('draft')
    expect(await refusal(() => publish(editor, filled()))).toBe('CALCULATORS_PUBLISH_FORBIDDEN')
    expect(await refusal(() => publish(editor, cleared()))).toBe('CALCULATORS_PUBLISH_FORBIDDEN')
  })

  it('an approver, a site manager and a platform admin can publish numbers and clear them', async () => {
    for (const u of [approver, manager, admin]) {
      expect(((await publish(u, filled())) as { _status?: string })._status, u.role as string).toBe('published')
      const back = (await publish(u, cleared())) as { meritParts?: unknown[] }
      expect(back.meritParts ?? [], u.role as string).toHaveLength(0)
    }
  })

  it('a contributor and an auditor cannot change it; an auditor can read it, drafts included', async () => {
    for (const u of [contributor, auditor]) {
      expect(await can(() => draft(u, filled())), u.role as string).toBe(false)
      expect(await can(() => publish(u, filled())), u.role as string).toBe(false)
    }
    expect(await can(() => payload.findGlobal({ slug: SLUG, draft: true, ...as(auditor) }))).toBe(true)
  })

  it('restoring an old version publishes it, so an editor cannot', async () => {
    await publish(admin, filled())
    const versions = await payload.findGlobalVersions({ slug: SLUG, limit: 1, ...as(admin) })
    const id = versions.docs[0]!.id
    expect(await refusal(() => payload.restoreGlobalVersion({ slug: SLUG, id, ...as(editor) }))).not.toBe(null)
    await publish(admin, cleared())
  })
})

describe('what must be true to publish', () => {
  const cases: Array<[string, string, () => Record<string, unknown>]> = [
    ['merit shares that add up to 90', 'MERIT_WEIGHTS', () => filled({ meritParts: [{ label: 'A', weight: 60 }, { label: 'B', weight: 30 }] })],
    ['official merit numbers with no source', 'MERIT_SOURCE', () => official({ meritSource: '' })],
    ['official merit numbers with an http source', 'MERIT_SOURCE', () => official({ meritSource: 'http://example.invalid/x' })],
    ['official merit numbers with no date', 'MERIT_DATE', () => official({ meritVerifiedAt: null })],
    ['official merit numbers dated in the future', 'MERIT_DATE', () => official({ meritVerifiedAt: '2031-01-01' })],
    ['official fees with no source', 'FEES_SOURCE', () => official({ feesSource: '' })],
    ['official fees with no date', 'FEES_DATE', () => official({ feesVerifiedAt: null })],
    ['official merit numbers with no parts', 'MERIT_OFFICIAL_EMPTY', () => official({ meritParts: [] })],
    ['a fee row with 0 semesters', 'FEES_ROW_INVALID', () => filled({ feeRows: [{ ...ROWS[0], semesters: 0 }] })],
  ]
  it.each(cases)('refuses %s at publish, and says why', async (_label, code, make) => {
    let data: { code?: string; problems?: string[] } | null = null
    try {
      await publish(approver, make())
    } catch (e) {
      data = (e as { data?: { code?: string; problems?: string[] } }).data ?? {}
    }
    expect(data, 'the publish must be refused').not.toBeNull()
    // A row the fields' own limits already refuse (0 semesters) never reaches our rule; everything else must name its problem.
    if (code !== 'FEES_ROW_INVALID') {
      expect(data!.code, JSON.stringify(data)).toBe('CALCULATORS_PROBLEM')
      expect(data!.problems, JSON.stringify(data)).toContain(code)
    }
    await publish(admin, cleared())
  })

  it('names the problem in the refusal for rules the fields cannot catch', async () => {
    const err = await refusal(() => publish(approver, filled({ meritParts: [{ label: 'A', weight: 60 }, { label: 'B', weight: 30 }] })))
    expect(err).toBe('CALCULATORS_PROBLEM')
    await publish(admin, cleared())
  })

  it('good numbers publish, official or not; an empty global publishes too', async () => {
    expect(await can(() => publish(approver, filled()))).toBe(true)
    expect(await can(() => publish(approver, official()))).toBe(true)
    expect(await can(() => publish(approver, cleared()))).toBe(true)
  })
})

describe('what the public sees', () => {
  it('reads the published numbers only: a draft after it is never returned without a user', async () => {
    await publish(admin, filled({ meritParts: [{ label: 'Published part', weight: 100 }] }))
    await draft(editor, filled({ meritParts: [{ label: 'Draft part, not yet approved', weight: 100 }] }))
    const pub = (await payload.findGlobal({ slug: SLUG, draft: false, overrideAccess: false })) as { meritParts?: Array<{ label?: string }> }
    expect(pub.meritParts?.[0]?.label).toBe('Published part')
    const asked = (await payload.findGlobal({ slug: SLUG, draft: true, overrideAccess: false })) as { meritParts?: Array<{ label?: string }> }
    expect(asked.meritParts?.[0]?.label).toBe('Published part')
    const staff = (await payload.findGlobal({ slug: SLUG, draft: true, ...as(approver) })) as { meritParts?: Array<{ label?: string }> }
    expect(staff.meritParts?.[0]?.label).toBe('Draft part, not yet approved')
    await publish(admin, cleared())
  })
})

describe('what the calculators use', () => {
  it('the Sample numbers until something is published, then the published numbers, never a later draft', async () => {
    await publish(admin, cleared())
    let view = await readCalculators()
    expect(view.merit).toBe(MERIT)
    expect(view.fees).toBe(FEES)
    await publish(approver, filled())
    view = await readCalculators()
    expect(view.merit.parts.map((p) => [p.label, p.weight])).toEqual([['Matric', 10], ['Intermediate', 40], ['Entry test', 50]])
    expect(view.fees.rows[0]).toMatchObject({ name: 'BS programmes (test numbers)', semesters: 8, admission: 15000, tuition: 25000, other: 4000 })
    expect(view.merit.provenance).toEqual({ verified: false })
    await draft(editor, filled({ meritParts: [{ label: 'Later draft', weight: 100 }] }))
    expect((await readCalculators()).merit.parts[0]!.label).toBe('Matric')
    await publish(admin, cleared())
  })

  it('official numbers carry their source and day; the other calculator can stay Sample', async () => {
    await publish(approver, official({ feesVerified: false, feesSource: '', feesVerifiedAt: null }))
    const view = await readCalculators()
    expect(view.merit.provenance).toEqual({ verified: true, source: 'https://example.invalid/test-rules.pdf', verifiedAt: '2026-12-01' })
    expect(view.fees.provenance).toEqual({ verified: false })
    await publish(admin, cleared())
  })
})

describe('telling the public site', () => {
  it('a publish refreshes the calculators tag and the calculators page, once each', async () => {
    await payload.updateGlobal({ slug: SLUG, data: { ...filled(), _status: 'published' } as never, overrideAccess: true })
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([['global_admission-calculators', 'max']])
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([['/admissions/calculators']])
    await publish(admin, cleared())
  })

  it('nothing is refreshed when the request switches refreshing off, and a failing refresh never blocks the save', async () => {
    await publish(admin, cleared())
    vi.mocked(revalidateTag).mockClear()
    await payload.updateGlobal({ slug: SLUG, data: { ...cleared(), _status: 'published' } as never, overrideAccess: true, context: { disableRevalidate: true } })
    expect(revalidateTag).not.toHaveBeenCalled()
    vi.mocked(revalidateTag).mockImplementationOnce(() => {
      throw new Error('cache unavailable')
    })
    const out = (await publish(admin, cleared())) as { _status?: string }
    expect(out._status).toBe('published')
  })
})
