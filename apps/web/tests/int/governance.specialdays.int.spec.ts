// @vitest-environment node
/**
 * The `special-days` collection (docs/briefs/special-days.md, prediction SPECIAL-DAYS-a).
 * Real Postgres, access enforced. Who may publish, what must be true to publish, what the public can read, what the
 * site draws from the clock, and what is refreshed on a save.
 */
import { revalidatePath, revalidateTag } from 'next/cache'
import type { Payload } from 'payload'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}))

import type { User } from '../../src/payload-types'
import { getSpecialTreatment } from '../../src/site/lib/content'
import { as, can, getTestPayload, makeUser, refusal } from '../helpers/governance'

let payload: Payload
let admin: User, manager: User, approver: User, editor: User, contributor: User, auditor: User

const SLUG = 'special-days' as never
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString()

const day = (over: Record<string, unknown> = {}) => ({
  title: 'Independence Day',
  level: 'major',
  repeats: false,
  startsAt: hours(-1),
  endsAt: hours(48),
  headline: 'Happy Independence Day',
  message: 'Wishing the University of Swat family a joyful day.',
  ribbonText: 'Happy Independence Day',
  ...over,
})

const create = (u: User, data: Record<string, unknown>, draft = true) =>
  payload.create({ collection: SLUG, data: { ...data, ...(draft ? {} : { _status: 'published' }) } as never, draft, ...as(u) }) as unknown as Promise<{ id: number; _status?: string }>
const publish = (u: User, id: number, data: Record<string, unknown> = {}) =>
  payload.update({ collection: SLUG, id, data: { ...data, _status: 'published' } as never, ...as(u) }) as unknown as Promise<{ _status?: string }>

const made: number[] = []
const keep = async (p: Promise<{ id: number; _status?: string }>) => {
  const d = await p
  made.push(d.id)
  return d
}

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  manager = await makeUser(payload, 'siteManager')
  approver = await makeUser(payload, 'approver', ['registrar'])
  editor = await makeUser(payload, 'editor', ['registrar'])
  contributor = await makeUser(payload, 'contributor', ['registrar'])
  auditor = await makeUser(payload, 'auditor')
}, 120_000)

beforeEach(() => {
  vi.mocked(revalidateTag).mockClear()
  vi.mocked(revalidatePath).mockClear()
})

afterEach(async () => {
  while (made.length > 0) {
    const id = made.pop()!
    await payload.delete({ collection: SLUG, id, overrideAccess: true, context: { disableRevalidate: true } }).catch(() => {})
  }
})

describe('who can change it', () => {
  it('an editor saves a draft, even an incomplete one, but cannot publish it', async () => {
    const d = await keep(create(editor, day({ headline: '', message: '' })))
    expect(d._status).toBe('draft')
    expect(await refusal(() => publish(editor, d.id, day()))).toBe('SPECIAL_DAY_PUBLISH_FORBIDDEN')
  })

  it('an approver, a site manager and a platform admin can publish', async () => {
    for (const u of [approver, manager, admin]) {
      const d = await keep(create(u, day()))
      expect((await publish(u, d.id))._status, u.role as string).toBe('published')
    }
  })

  it('a contributor and an auditor cannot create one; an auditor can read drafts', async () => {
    for (const u of [contributor, auditor]) expect(await can(() => create(u, day())), u.role as string).toBe(false)
    const d = await keep(create(admin, day()))
    expect(await can(() => payload.findByID({ collection: SLUG, id: d.id, draft: true, ...as(auditor) }))).toBe(true)
  })

  it('only an admin deletes', async () => {
    const d = await keep(create(editor, day()))
    expect(await can(() => payload.delete({ collection: SLUG, id: d.id, ...as(editor) }))).toBe(false)
    expect(await can(() => payload.delete({ collection: SLUG, id: d.id, ...as(approver) }))).toBe(false)
    expect(await can(() => payload.delete({ collection: SLUG, id: d.id, ...as(manager) }))).toBe(true)
    made.pop()
  })

  it('restoring an old version publishes it, so an editor cannot', async () => {
    const d = await keep(create(admin, day()))
    await publish(admin, d.id, { message: 'Second wording of the greeting.' })
    const versions = await payload.findVersions({ collection: SLUG, where: { parent: { equals: d.id } }, limit: 5, ...as(admin) })
    const id = versions.docs.at(-1)!.id
    expect(await refusal(() => payload.restoreVersion({ collection: SLUG, id, ...as(editor) }))).not.toBe(null)
  })
})

describe('what must be true to publish', () => {
  const cases: Array<[string, Record<string, unknown>, string]> = [
    ['no headline', { headline: '  ' }, 'SPECIAL_DAY_PROBLEM'],
    ['no message', { message: '' }, 'SPECIAL_DAY_PROBLEM'],
    ['a Major day with no ribbon text', { ribbonText: '' }, 'SPECIAL_DAY_PROBLEM'],
    ['a one-off day that has already ended', { startsAt: hours(-48), endsAt: hours(-24) }, 'SPECIAL_DAY_PROBLEM'],
    ['an end before the start', { startsAt: hours(5), endsAt: hours(2) }, 'SPECIAL_DAY_PROBLEM'],
    ['a one-off day with no dates', { startsAt: null, endsAt: null }, 'SPECIAL_DAY_PROBLEM'],
    ['a yearly day with an impossible date', { repeats: true, month: 2, day: 30, startsAt: null, endsAt: null }, 'SPECIAL_DAY_PROBLEM'],
    ['a tentative day that repeats', { repeats: true, month: 8, day: 14, tentative: true, startsAt: null, endsAt: null }, 'SPECIAL_DAY_PROBLEM'],
    ['a popup on a Standard day', { level: 'standard', popupEnabled: true, popupMessage: 'Joy' }, 'SPECIAL_DAY_PROBLEM'],
    ['a popup with no message', { popupEnabled: true }, 'SPECIAL_DAY_PROBLEM'],
    ['a button with text but no link', { linkLabel: 'Read' }, 'SPECIAL_DAY_PROBLEM'],
    ['a special logo with no picture', { logoStyle: 'custom' }, 'SPECIAL_DAY_PROBLEM'],
  ]
  it.each(cases)('refuses %s at publish, and the same content saves as a draft', async (_label, over, code) => {
    expect(await refusal(() => create(approver, day(over), false))).toBe(code)
    expect(await can(() => keep(create(editor, day(over))))).toBe(true)
  })

  it('refuses a button link that runs a script', async () => {
    expect(await can(() => create(approver, day({ linkLabel: 'Read', linkUrl: 'javascript:alert(1)' }), false))).toBe(false)
  })

  it('publishes good days: yearly, one-off tentative, Quiet, Standard with no ribbon', async () => {
    const ok: Record<string, unknown>[] = [
      day({ repeats: true, month: 8, day: 14, lengthDays: 1, startsAt: null, endsAt: null }),
      day({ title: 'Eid ul Fitr', tentative: true }),
      day({ level: 'quiet', title: 'Remembrance', ribbonText: 'We remember' }),
      day({ level: 'standard', ribbonText: '' }),
      day({ popupEnabled: true, popupTitle: 'Greetings', popupMessage: 'Joy', footerLine: 'Pakistan Zindabad' }),
    ]
    for (const data of ok) expect((await keep(create(approver, data, false)))._status).toBe('published')
  })
})

describe('what the public sees', () => {
  it('reads published days only: a draft is never returned without a user', async () => {
    const live = await keep(create(admin, day({ title: 'Live day' }), false))
    const hidden = await keep(create(editor, day({ title: 'Hidden draft' })))
    const anon = await payload.find({ collection: SLUG, draft: true, overrideAccess: false, limit: 100, pagination: false })
    const ids = (anon.docs as unknown as { id: number }[]).map((x) => x.id)
    expect(ids).toContain(live.id)
    expect(ids).not.toContain(hidden.id)
    const staff = await payload.find({ collection: SLUG, draft: true, limit: 100, pagination: false, ...as(approver) })
    expect((staff.docs as unknown as { id: number }[]).map((x) => x.id)).toContain(hidden.id)
  })
})

describe('what the site draws', () => {
  it('draws a published day that is active, and nothing for a draft, a future day or an ended day', async () => {
    expect((await getSpecialTreatment()).slides).toEqual([])
    await keep(create(editor, day({ title: 'Draft only' })))
    expect((await getSpecialTreatment()).slides).toEqual([])

    await keep(create(admin, day({ title: 'Future', startsAt: hours(24), endsAt: hours(48) }), false))
    expect((await getSpecialTreatment()).slides).toEqual([])

    const live = await keep(create(admin, day({ title: 'Now', popupEnabled: true, popupMessage: 'Joy', footerLine: 'Zindabad', linkLabel: 'Read', linkUrl: '/posts' }), false))
    const t = await getSpecialTreatment()
    expect(t.slides.map((s) => s.day.id)).toEqual([live.id])
    expect(t.ribbon?.text).toBe('Happy Independence Day')
    expect(t.popup?.day.id).toBe(live.id)
    expect(t.footer?.text).toBe('Zindabad')
    expect(t.slides[0]?.day.cta).toEqual({ label: 'Read', href: '/posts' })
    expect(t.muted).toBeNull()
  })

  it('a Quiet day takes over: muted look, calm ribbon, no popup, no footer line', async () => {
    await keep(create(admin, day({ title: 'Festive', popupEnabled: true, popupMessage: 'Joy', footerLine: 'Party' }), false))
    const quiet = await keep(create(admin, day({ title: 'Quiet', level: 'quiet', headline: 'In memory', ribbonText: 'We remember' }), false))
    const t = await getSpecialTreatment()
    expect(t.muted).not.toBeNull()
    expect(t.slides.map((s) => s.day.id)).toEqual([quiet.id])
    expect(t.ribbon?.text).toBe('We remember')
    expect(t.popup).toBeNull()
    expect(t.footer).toBeNull()
  })

  it('a yearly day is active on its date, in Pakistan time, with nobody editing it', async () => {
    const pk = new Date(Date.now() + 5 * 3_600_000)
    await keep(create(admin, day({ repeats: true, month: pk.getUTCMonth() + 1, day: pk.getUTCDate(), lengthDays: 1, startsAt: null, endsAt: null }), false))
    expect((await getSpecialTreatment()).slides).toHaveLength(1)
  })
})

describe('telling the public site', () => {
  it('a publish refreshes the special days tag and every page', async () => {
    const d = await keep(create(admin, day()))
    vi.mocked(revalidateTag).mockClear()
    vi.mocked(revalidatePath).mockClear()
    // Trusted server code with no `disableRevalidate`: the way a real save from the admin behaves.
    await payload.update({ collection: SLUG, id: d.id, data: { _status: 'published' } as never, overrideAccess: true })
    expect(vi.mocked(revalidateTag).mock.calls).toEqual([['collection_special-days', 'max']])
    expect(vi.mocked(revalidatePath).mock.calls).toEqual([['/', 'layout']])
  })

  it('a failing refresh never blocks the save', async () => {
    const d = await keep(create(admin, day()))
    vi.mocked(revalidateTag).mockImplementationOnce(() => {
      throw new Error('cache unavailable')
    })
    const out = (await payload.update({ collection: SLUG, id: d.id, data: { _status: 'published' } as never, overrideAccess: true })) as { _status?: string }
    expect(out._status).toBe('published')
  })
})
