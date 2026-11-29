// @vitest-environment node
/**
 * The `emergency-banner` global (docs/briefs/emergency-banner.md, prediction HOME-BANNER-a).
 * Real Postgres, access enforced. Who may publish, what must be true to publish, what the public can read,
 * and what is refreshed on a save.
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
import { getEmergencyBanner } from '../../src/site/lib/content'
import { as, can, getTestPayload, makeUser, refusal } from '../helpers/governance'

let payload: Payload
let admin: User, manager: User, approver: User, editor: User, contributor: User, auditor: User

const SLUG = 'emergency-banner' as const
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString()

const on = (over: Record<string, unknown> = {}) => ({
  active: true,
  kind: 'emergency',
  heading: 'Campus closed',
  message: 'The campus is closed tomorrow because of the weather.',
  linkLabel: null,
  linkUrl: null,
  showUntil: null,
  ...over,
})
const off = () => on({ active: false })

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
  await publish(admin, off()) // a known starting point: published, switched off
}, 120_000)

beforeEach(() => {
  vi.mocked(revalidateTag).mockClear()
  vi.mocked(revalidatePath).mockClear()
})

describe('who can change it', () => {
  it('an editor saves a draft, even an incomplete one, but cannot publish or take it down', async () => {
    const saved = await draft(editor, on({ message: '' }))
    expect(saved._status).toBe('draft')
    expect(await refusal(() => publish(editor, on()))).toBe('BANNER_PUBLISH_FORBIDDEN')
    expect(await refusal(() => publish(editor, off()))).toBe('BANNER_PUBLISH_FORBIDDEN')
  })

  it('an approver, a site manager and a platform admin can publish it, and take it down', async () => {
    for (const u of [approver, manager, admin]) {
      expect(((await publish(u, on())) as { _status?: string })._status, u.role as string).toBe('published')
      expect(((await publish(u, off())) as { active?: boolean }).active, u.role as string).toBe(false)
    }
  })

  it('a contributor and an auditor cannot change it; an auditor can read it, drafts included', async () => {
    for (const u of [contributor, auditor]) {
      expect(await can(() => draft(u, on())), u.role as string).toBe(false)
      expect(await can(() => publish(u, on())), u.role as string).toBe(false)
    }
    expect(await can(() => payload.findGlobal({ slug: SLUG, draft: true, ...as(auditor) }))).toBe(true)
  })

  it('restoring an old version publishes it, so an editor cannot', async () => {
    await publish(admin, on({ message: 'Version to restore' }))
    const versions = await payload.findGlobalVersions({ slug: SLUG, limit: 1, ...as(admin) })
    const id = versions.docs[0]!.id
    expect(await refusal(() => payload.restoreGlobalVersion({ slug: SLUG, id, ...as(editor) }))).not.toBe(null)
    await publish(admin, off())
  })
})

describe('what must be true to publish', () => {
  const cases: Array<[string, () => Record<string, unknown>]> = [
    ['an active banner with no message', () => on({ message: '   ' })],
    ['an active banner whose hide-after time has passed', () => on({ showUntil: hours(-1) })],
    ['a button with text but no link', () => on({ linkLabel: 'Read the notice' })],
    ['a button with a link but no text', () => on({ linkUrl: '/notices' })],
    ['a button link that runs a script', () => on({ linkLabel: 'Read', linkUrl: 'javascript:alert(1)' })],
  ]
  it.each(cases)('refuses %s at publish, and the same content saves as a draft', async (_label, make) => {
    expect(await can(() => publish(approver, make()))).toBe(false)
    expect(await can(() => draft(editor, make()))).toBe(true)
    await publish(admin, off())
  })

  it('a banner that is switched off publishes with anything in it: that is how an old one is taken down', async () => {
    expect(await can(() => publish(approver, { ...off(), message: '', showUntil: hours(-5) }))).toBe(true)
  })

  it('a good banner publishes, with a button and a future end time', async () => {
    const out = (await publish(approver, on({ linkLabel: 'Read the notice', linkUrl: '/notices', showUntil: hours(5) }))) as {
      active?: boolean
      kind?: string
    }
    expect(out).toMatchObject({ active: true, kind: 'emergency' })
    await publish(admin, off())
  })
})

describe('what the public sees', () => {
  it('reads the published banner only: a draft after it is never returned without a user', async () => {
    await publish(admin, on({ message: 'Published message' }))
    await draft(editor, on({ message: 'Draft message, not yet approved' }))
    const pub = (await payload.findGlobal({ slug: SLUG, draft: false, overrideAccess: false })) as { message?: string }
    expect(pub.message).toBe('Published message')
    // Asking for the draft without being signed in still gives the published one.
    const asked = (await payload.findGlobal({ slug: SLUG, draft: true, overrideAccess: false })) as { message?: string }
    expect(asked.message).toBe('Published message')
    // Staff do see the draft.
    const staff = (await payload.findGlobal({ slug: SLUG, draft: true, ...as(approver) })) as { message?: string }
    expect(staff.message).toBe('Draft message, not yet approved')
    await publish(admin, off())
  })

  it('is off by default', async () => {
    const d = (await payload.findGlobal({ slug: SLUG, draft: false, overrideAccess: false })) as { active?: boolean }
    expect(d.active).toBe(false)
  })
})

describe('what the site draws', () => {
  it('hands the page the published banner, never the draft; off or expired draws nothing', async () => {
    await publish(admin, off())
    expect(await getEmergencyBanner()).toBeNull()
    await publish(approver, on({ kind: 'notice', heading: null, message: 'Published notice', linkLabel: 'More', linkUrl: '/notices', showUntil: hours(2) }))
    const b = await getEmergencyBanner()
    expect(b).toMatchObject({ kind: 'notice', kindLabel: 'Notice', heading: '', message: 'Published notice', link: { label: 'More', href: '/notices' } })
    expect(b?.until).toBeTruthy()
    await draft(editor, on({ message: 'A later, unapproved draft' }))
    expect((await getEmergencyBanner())?.message).toBe('Published notice')
    await publish(admin, off())
    expect(await getEmergencyBanner()).toBeNull()
  })
})

describe('telling the public site', () => {
  it('a publish refreshes the banner tag and every page, once each', async () => {
    await payload.updateGlobal({ slug: SLUG, data: { ...on(), _status: 'published' } as never, overrideAccess: true })
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([['global_emergency-banner', 'max']])
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([['/', 'layout']])
    await publish(admin, off())
  })

  it('nothing is refreshed when the request switches it off, and a failing refresh never blocks the save', async () => {
    await publish(admin, off())
    vi.mocked(revalidateTag).mockClear()
    await payload.updateGlobal({
      slug: SLUG,
      data: { ...off(), _status: 'published' } as never,
      overrideAccess: true,
      context: { disableRevalidate: true },
    })
    expect(revalidateTag).not.toHaveBeenCalled()
    vi.mocked(revalidateTag).mockImplementationOnce(() => {
      throw new Error('cache unavailable')
    })
    const out = (await publish(admin, off())) as { _status?: string }
    expect(out._status).toBe('published')
  })
})
