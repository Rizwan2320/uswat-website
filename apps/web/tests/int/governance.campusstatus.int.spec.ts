// @vitest-environment node
/**
 * The `campus-status` global (docs/briefs/campus-status.md, prediction CAMPUS-STATUS-a).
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
import { getCampusStatus } from '../../src/site/lib/content'
import { as, can, getTestPayload, makeUser, refusal } from '../helpers/governance'

let payload: Payload
let admin: User, manager: User, approver: User, editor: User, contributor: User, auditor: User

const SLUG = 'campus-status' as const
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString()

const closed = (over: Record<string, unknown> = {}) => ({
  situation: 'closed',
  message: 'Closed tomorrow because of heavy snow.',
  startsAt: null,
  endsAt: null,
  linkLabel: null,
  linkUrl: null,
  ...over,
})
const open = () => closed({ situation: 'open' })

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
  await publish(admin, open()) // a known starting point: published, Open as usual
}, 120_000)

beforeEach(() => {
  vi.mocked(revalidateTag).mockClear()
  vi.mocked(revalidatePath).mockClear()
})

describe('who can change it', () => {
  it('an editor saves a draft, even an invalid one, but cannot publish or clear it', async () => {
    const saved = await draft(editor, closed({ endsAt: hours(-2) }))
    expect(saved._status).toBe('draft')
    expect(await refusal(() => publish(editor, closed()))).toBe('CAMPUS_PUBLISH_FORBIDDEN')
    expect(await refusal(() => publish(editor, open()))).toBe('CAMPUS_PUBLISH_FORBIDDEN')
  })

  it('an approver, a site manager and a platform admin can publish a status and clear it', async () => {
    for (const u of [approver, manager, admin]) {
      expect(((await publish(u, closed())) as { _status?: string })._status, u.role as string).toBe('published')
      expect(((await publish(u, open())) as { situation?: string }).situation, u.role as string).toBe('open')
    }
  })

  it('a contributor and an auditor cannot change it; an auditor can read it, drafts included', async () => {
    for (const u of [contributor, auditor]) {
      expect(await can(() => draft(u, closed())), u.role as string).toBe(false)
      expect(await can(() => publish(u, closed())), u.role as string).toBe(false)
    }
    expect(await can(() => payload.findGlobal({ slug: SLUG, draft: true, ...as(auditor) }))).toBe(true)
  })

  it('restoring an old version publishes it, so an editor cannot', async () => {
    await publish(admin, closed({ message: 'Version to restore' }))
    const versions = await payload.findGlobalVersions({ slug: SLUG, limit: 1, ...as(admin) })
    const id = versions.docs[0]!.id
    expect(await refusal(() => payload.restoreGlobalVersion({ slug: SLUG, id, ...as(editor) }))).not.toBe(null)
    await publish(admin, open())
  })
})

describe('what must be true to publish', () => {
  const cases: Array<[string, () => Record<string, unknown>]> = [
    ['an "Until" time that has passed', () => closed({ endsAt: hours(-1) })],
    ['a start that is not before the end', () => closed({ startsAt: hours(5), endsAt: hours(2) })],
    ['link text with no address', () => closed({ linkLabel: 'Read the notice' })],
    ['an address with no link text', () => closed({ linkUrl: '/notices' })],
    ['a link address that runs a script', () => closed({ linkLabel: 'Read', linkUrl: 'javascript:alert(1)' })],
  ]
  it.each(cases)('refuses %s at publish, and the same content saves as a draft', async (_label, make) => {
    expect(await can(() => publish(approver, make()))).toBe(false)
    expect(await can(() => draft(editor, make()))).toBe(true)
    await publish(admin, open())
  })

  it('Open as usual publishes with anything in it: that is how an old closure is taken down', async () => {
    expect(await can(() => publish(approver, { ...open(), message: '', endsAt: hours(-5) }))).toBe(true)
  })

  it('a closure with no sentence and no times publishes, and so does a good future window with a link', async () => {
    expect(await can(() => publish(approver, closed({ message: '' })))).toBe(true)
    const out = (await publish(approver, closed({ situation: 'exams', startsAt: hours(1), endsAt: hours(30), linkLabel: 'Datesheet', linkUrl: '/notices' }))) as {
      situation?: string
    }
    expect(out.situation).toBe('exams')
    await publish(admin, open())
  })
})

describe('what the public sees', () => {
  it('reads the published status only: a draft after it is never returned without a user', async () => {
    await publish(admin, closed({ message: 'Published sentence' }))
    await draft(editor, closed({ message: 'Draft sentence, not yet approved' }))
    const pub = (await payload.findGlobal({ slug: SLUG, draft: false, overrideAccess: false })) as { message?: string }
    expect(pub.message).toBe('Published sentence')
    const asked = (await payload.findGlobal({ slug: SLUG, draft: true, overrideAccess: false })) as { message?: string }
    expect(asked.message).toBe('Published sentence')
    const staff = (await payload.findGlobal({ slug: SLUG, draft: true, ...as(approver) })) as { message?: string }
    expect(staff.message).toBe('Draft sentence, not yet approved')
    await publish(admin, open())
  })

  it('is Open as usual by default', async () => {
    const d = (await payload.findGlobal({ slug: SLUG, draft: false, overrideAccess: false })) as { situation?: string }
    expect(d.situation).toBe('open')
  })
})

describe('what the site draws', () => {
  it('hands the page the published status, never the draft; Open as usual draws nothing', async () => {
    await publish(admin, open())
    expect(await getCampusStatus()).toBeNull()
    await publish(approver, closed({ situation: 'online', message: '', endsAt: hours(2) }))
    const v = await getCampusStatus()
    expect(v).toMatchObject({ status: 'online', label: 'Classes online', message: 'Classes are being held online.', standard: true })
    expect(v?.until).toBeTruthy()
    await draft(editor, closed({ message: 'A later, unapproved draft' }))
    expect((await getCampusStatus())?.status).toBe('online')
    await publish(admin, open())
    expect(await getCampusStatus()).toBeNull()
  })
})

describe('telling the public site', () => {
  it('a publish refreshes the status tag and every page, once each', async () => {
    await payload.updateGlobal({ slug: SLUG, data: { ...closed(), _status: 'published' } as never, overrideAccess: true })
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([['global_campus-status', 'max']])
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([['/', 'layout']])
    await publish(admin, open())
  })

  it('nothing is refreshed when the request switches refreshing off, and a failing refresh never blocks the save', async () => {
    await publish(admin, open())
    vi.mocked(revalidateTag).mockClear()
    await payload.updateGlobal({
      slug: SLUG,
      data: { ...open(), _status: 'published' } as never,
      overrideAccess: true,
      context: { disableRevalidate: true },
    })
    expect(revalidateTag).not.toHaveBeenCalled()
    vi.mocked(revalidateTag).mockImplementationOnce(() => {
      throw new Error('cache unavailable')
    })
    const out = (await publish(admin, open())) as { _status?: string }
    expect(out._status).toBe('published')
  })
})
