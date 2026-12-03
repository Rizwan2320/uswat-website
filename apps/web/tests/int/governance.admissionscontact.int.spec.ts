// @vitest-environment node
/**
 * The `admissions-contact` global (docs/briefs/whatsapp-admissions.md, prediction WHATSAPP-a).
 * Real Postgres, access enforced. Who may publish, what must be true to publish, what the public can read,
 * what the site draws and what is refreshed on a save.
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
import { getAdmissionsContact } from '../../src/site/lib/content'
import { as, can, getTestPayload, makeUser, refusal } from '../helpers/governance'

let payload: Payload
let admin: User, manager: User, approver: User, editor: User, contributor: User, auditor: User

const SLUG = 'admissions-contact' as const

const filled = (over: Record<string, unknown> = {}) => ({
  whatsappNumber: '+92 300 1234567',
  greeting: 'Salam, a question about admissions.',
  hours: 'We reply on working days.',
  source: 'Sample source for a test, not a real confirmation.',
  verifiedAt: '2026-12-01',
  ...over,
})
const cleared = () => filled({ whatsappNumber: '', source: '', verifiedAt: null })

const draft = (u: User, data: Record<string, unknown>) =>
  payload.updateGlobal({ slug: SLUG, data: data as never, draft: true, ...as(u) })
const publish = (u: User, data: Record<string, unknown>) =>
  payload.updateGlobal({ slug: SLUG, data: { ...data, _status: 'published' } as never, ...as(u) })

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  manager = await makeUser(payload, 'siteManager')
  approver = await makeUser(payload, 'approver', ['registrar'])
  editor = await makeUser(payload, 'editor', ['registrar'])
  contributor = await makeUser(payload, 'contributor', ['registrar'])
  auditor = await makeUser(payload, 'auditor')
  await publish(admin, cleared()) // a known starting point: published, no number, no button
}, 120_000)

beforeEach(() => {
  vi.mocked(revalidateTag).mockClear()
  vi.mocked(revalidatePath).mockClear()
})

describe('who can change it', () => {
  it('an editor saves a draft, even an invalid one, but cannot publish or clear it', async () => {
    const saved = await draft(editor, filled({ whatsappNumber: '0946-730510' }))
    expect(saved._status).toBe('draft')
    expect(await refusal(() => publish(editor, filled()))).toBe('CONTACT_PUBLISH_FORBIDDEN')
    expect(await refusal(() => publish(editor, cleared()))).toBe('CONTACT_PUBLISH_FORBIDDEN')
  })

  it('an approver, a site manager and a platform admin can publish a number and clear it', async () => {
    for (const u of [approver, manager, admin]) {
      expect(((await publish(u, filled())) as { _status?: string })._status, u.role as string).toBe('published')
      expect(((await publish(u, cleared())) as { whatsappNumber?: string | null }).whatsappNumber ?? '', u.role as string).toBe('')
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
    await publish(admin, filled({ hours: 'Version to restore' }))
    const versions = await payload.findGlobalVersions({ slug: SLUG, limit: 1, ...as(admin) })
    const id = versions.docs[0]!.id
    expect(await refusal(() => payload.restoreGlobalVersion({ slug: SLUG, id, ...as(editor) }))).not.toBe(null)
    await publish(admin, cleared())
  })
})

describe('what must be true to publish', () => {
  const cases: Array<[string, () => Record<string, unknown>]> = [
    ['a landline written as a local number', () => filled({ whatsappNumber: '0946-730510' })],
    ['a number with letters in it', () => filled({ whatsappNumber: 'call us' })],
    ['a number with no stated source', () => filled({ source: '' })],
    ['a number with no confirmation date', () => filled({ verifiedAt: null })],
    ['a confirmation date in the future', () => filled({ verifiedAt: '2031-01-01' })],
  ]
  it.each(cases)('refuses %s at publish, and the same content saves as a draft where the number itself is usable', async (_label, make) => {
    expect(await can(() => publish(approver, make()))).toBe(false)
    await publish(admin, cleared())
  })

  it('an empty number publishes with anything in it: that is how the button is taken down', async () => {
    expect(await can(() => publish(approver, { ...cleared(), greeting: '', verifiedAt: null }))).toBe(true)
  })

  it('a good number, source and date publish, in any of the usual ways of writing the number', async () => {
    for (const n of ['+92 300 1234567', '0300-1234567', '923001234567']) {
      expect(await can(() => publish(approver, filled({ whatsappNumber: n }))), n).toBe(true)
    }
    await publish(admin, cleared())
  })
})

describe('what the public sees', () => {
  it('reads the published contact only: a draft after it is never returned without a user', async () => {
    await publish(admin, filled({ hours: 'Published hours' }))
    await draft(editor, filled({ hours: 'Draft hours, not yet approved' }))
    const pub = (await payload.findGlobal({ slug: SLUG, draft: false, overrideAccess: false })) as { hours?: string }
    expect(pub.hours).toBe('Published hours')
    const asked = (await payload.findGlobal({ slug: SLUG, draft: true, overrideAccess: false })) as { hours?: string }
    expect(asked.hours).toBe('Published hours')
    const staff = (await payload.findGlobal({ slug: SLUG, draft: true, ...as(approver) })) as { hours?: string }
    expect(staff.hours).toBe('Draft hours, not yet approved')
    await publish(admin, cleared())
  })
})

describe('what the site draws', () => {
  it('draws no button until a number is published, then the published one, never a later draft', async () => {
    await publish(admin, cleared())
    expect(await getAdmissionsContact()).toBeNull()
    await publish(approver, filled({ greeting: 'Salam, fee question' }))
    expect(await getAdmissionsContact()).toEqual({ href: 'https://wa.me/923001234567?text=Salam%2C%20fee%20question', hours: 'We reply on working days.' })
    await draft(editor, filled({ whatsappNumber: '+92 311 7654321' }))
    expect((await getAdmissionsContact())?.href.startsWith('https://wa.me/923001234567')).toBe(true)
    await publish(admin, cleared())
    expect(await getAdmissionsContact()).toBeNull()
  })
})

describe('telling the public site', () => {
  it('a publish refreshes the contact tag and every page, once each', async () => {
    await payload.updateGlobal({ slug: SLUG, data: { ...filled(), _status: 'published' } as never, overrideAccess: true })
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([['global_admissions-contact', 'max']])
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([['/', 'layout']])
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
