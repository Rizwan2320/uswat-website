// @vitest-environment node
/**
 * The event calendar file route (docs/briefs/event-countdown.md, prediction EVENT-COUNTDOWN-a), on a real database.
 * Only a published, current event is served; a draft, a missing slug or an archived event is a 404. Sample records only.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import { GET } from '../../src/app/(site)/(cms)/events/[slug]/calendar.ics/route'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

const DAY = 86_400_000
const tag = uniq('cal')
let payload: Payload
let editor: Awaited<ReturnType<typeof makeUser>>
let approver: Awaited<ReturnType<typeof makeUser>>

async function event(name: string, extra: Record<string, unknown> = {}, gov: Record<string, unknown> = {}, draftOnly = false) {
  const start = Date.now() + 5 * DAY
  const rec = (await payload.create({
    collection: 'events',
    draft: true,
    data: {
      title: `${tag} ${name}`,
      slug: `${tag}-${name}`,
      excerpt: 'Sample talk, with a comma; and a semicolon',
      venue: 'Sample Hall, Main Campus',
      startsAt: new Date(start).toISOString(),
      publishedAt: new Date().toISOString(),
      governance: { ownerOffice: 'Registrar', source: 'https://sample.invalid/e', expireAt: new Date(start + 3 * 3_600_000).toISOString(), ...gov },
      ...extra,
    } as never,
    ...as(editor),
  })) as unknown as { id: number }
  if (draftOnly) return rec.id
  await payload.update({ collection: 'events', id: rec.id, draft: true, data: { governance: { status: 'in_review' } } as never, ...as(editor) })
  await payload.update({ collection: 'events', id: rec.id, draft: true, data: { governance: { status: 'approved', verificationStatus: 'verified' } } as never, ...as(approver) })
  await payload.update({ collection: 'events', id: rec.id, data: { _status: 'published', governance: {} } as never, ...as(approver) })
  return rec.id
}
const get = (slug: string) => GET(new Request(`http://localhost/events/${slug}/calendar.ics`), { params: Promise.resolve({ slug }) })

beforeAll(async () => {
  payload = await getTestPayload()
  editor = await makeUser(payload, 'editor', ['Registrar'])
  approver = await makeUser(payload, 'approver', ['Registrar'])
  await event('talk')
  await event('draftonly', {}, {}, true)
}, 120_000)

describe('GET /events/{slug}/calendar.ics', () => {
  it('serves a published event as a calendar file with the right headers', async () => {
    const res = await get(`${tag}-talk`)
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/calendar; charset=utf-8')
    expect(res.headers.get('content-disposition')).toBe(`attachment; filename="${tag}-talk.ics"`)
    const body = await res.text()
    expect(body).toContain(`SUMMARY:${tag} talk`)
    expect(body).toContain('LOCATION:Sample Hall\\, Main Campus')
    expect(body).toContain('DESCRIPTION:Sample talk\\, with a comma\; and a semicolon')
    expect(body).toMatch(/DTSTART:\d{8}T\d{6}Z\r\n/)
    expect(body).toMatch(/DTEND:\d{8}T\d{6}Z\r\n/)
    expect(body).toContain(`URL:`)
    expect(body).toContain(`/events/${tag}-talk`)
  })
  it('the same event gives the same UID every time, so a calendar updates instead of duplicating', async () => {
    const uid = async () => /UID:(.*)\r\n/.exec(await (await get(`${tag}-talk`)).text())?.[1]
    expect(await uid()).toBe(await uid())
    expect(await uid()).toMatch(/^event-\d+@/)
  })
  it('a draft that was never published, and a slug that does not exist, are 404 with no file', async () => {
    for (const slug of [`${tag}-draftonly`, `${tag}-nothing-here`]) {
      const res = await get(slug)
      expect(res.status, slug).toBe(404)
      expect(res.headers.get('content-type') ?? '').not.toContain('calendar')
    }
  })
  it('a draft edit after publishing never leaks into the file', async () => {
    const id = await event('edited')
    await payload.update({ collection: 'events', id, draft: true, data: { title: `${tag} SECRET new title` } as never, ...as(editor) })
    const body = await (await get(`${tag}-edited`)).text()
    expect(body).toContain(`SUMMARY:${tag} edited`)
    expect(body).not.toContain('SECRET')
  })
  it('an archived event is not offered', async () => {
    const id = await event('old')
    expect((await get(`${tag}-old`)).status).toBe(200)
    // The lifecycle sweep archives an event after its end; do the same here as the system.
    await payload.update({ collection: 'events', id, data: { governance: { status: 'archived' } } as never, overrideAccess: true, context: { disableRevalidate: true } })
    expect((await get(`${tag}-old`)).status).toBe(404)
  })
})
