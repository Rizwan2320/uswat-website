// @vitest-environment node
/**
 * Pinned notices (docs/briefs/pinned-notices.md, prediction PINNED-NOTICES-a), on a real database.
 * Only published records are read; a pin holds a notice at the top of page 1 until its end time, then the notice
 * drops back into date order. Sample records only.
 */
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import { listArticles } from '@/site/articles/queries'
import { homeFeeds } from '@/site/home/cms'

import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString()
const NOW = Date.now()
const tag = uniq('pin')

let payload: Payload
let editor: Awaited<ReturnType<typeof makeUser>>
let approver: Awaited<ReturnType<typeof makeUser>>

async function notice(name: string, daysAgo: number, extra: Record<string, unknown> = {}, gov: Record<string, unknown> = {}, draftOnly = false) {
  const g = { ownerOffice: 'Registrar', source: 'https://sample.invalid/source', ...gov }
  const rec = (await payload.create({
    collection: 'notices',
    draft: true,
    data: { title: `${tag} ${name}`, slug: `${tag}-${name}`, publishedAt: iso(NOW - daysAgo * DAY), governance: g, ...extra } as never,
    ...as(editor),
  })) as unknown as { id: number }
  if (draftOnly) return rec.id
  const step = (governance: Record<string, unknown>) =>
    payload.update({ collection: 'notices', id: rec.id, draft: true, data: { governance } as never, ...as(approver) })
  await payload.update({ collection: 'notices', id: rec.id, draft: true, data: { governance: { status: 'in_review' } } as never, ...as(editor) })
  await step({ status: 'approved', verificationStatus: 'verified' })
  await payload.update({ collection: 'notices', id: rec.id, data: { _status: 'published', governance: {} } as never, ...as(approver) })
  return rec.id
}

// Leave nothing pinned behind: other test files read the same notices list and expect its normal order.
afterAll(async () => {
  await payload.delete({ collection: 'notices', where: { slug: { like: tag } }, overrideAccess: true }).catch(() => undefined)
})

const page1 = async () => (await listArticles('notices', { page: 1, view: 'current' })).items
const mine = async () => (await page1()).filter((i) => i.title.startsWith(tag))

beforeAll(async () => {
  payload = await getTestPayload()
  editor = await makeUser(payload, 'editor', ['Registrar'])
  approver = await makeUser(payload, 'approver', ['Registrar'])
  await notice('plain-new', 1)
  await notice('plain-mid', 5)
  await notice('pinned-old', 40, { pinToTop: true, pinUntil: iso(NOW + 3 * DAY) })
  await notice('pin-ended', 30, { pinToTop: true, pinUntil: iso(NOW - 1000) })
  await notice('unticked', 20, { pinToTop: false, pinUntil: iso(NOW + 3 * DAY) })
  await notice('pinned-expired', 50, { pinToTop: true }, { expireAt: iso(NOW - DAY) })
  await notice('pinned-draft', 2, { pinToTop: true }, {}, true)
}, 180_000)

describe('pinned notices on the list', () => {
  it('an older pinned notice comes before newer ones, is marked pinned, and appears once', async () => {
    const items = await page1()
    const titles = items.map((i) => i.title)
    expect(titles[0]).toBe(`${tag} pinned-old`)
    expect(items[0]!.pinned).toBe(true)
    expect(titles.filter((t) => t === `${tag} pinned-old`)).toHaveLength(1)
    expect(new Set(titles).size).toBe(titles.length)
  })

  it('the rest follow in date order, unmarked', async () => {
    const m = await mine()
    // A shared test database holds other notices, so page 1 may not reach the oldest of these: compare what is there.
    const expected = [`${tag} pinned-old`, `${tag} plain-new`, `${tag} plain-mid`, `${tag} unticked`, `${tag} pin-ended`]
    expect(m.length).toBeGreaterThanOrEqual(1)
    expect(m.map((i) => i.title)).toEqual(expected.slice(0, m.length))
    expect(m.slice(1).every((i) => !i.pinned)).toBe(true)
  })

  it('a pin whose end time has passed, an unticked box, an expired notice and a draft never pin', async () => {
    const titles = (await mine()).map((i) => i.title)
    expect(titles).not.toContain(`${tag} pinned-expired`)
    expect(titles).not.toContain(`${tag} pinned-draft`)
    expect((await mine()).find((i) => i.title === `${tag} pin-ended`)?.pinned).toBeUndefined()
  })

  it('shows at most three pins, the newest three; a fourth waits in date order', async () => {
    await notice('pin-a', 10, { pinToTop: true })
    await notice('pin-b', 11, { pinToTop: true })
    await notice('pin-c', 12, { pinToTop: true })
    const items = await page1()
    const pinned = items.filter((i) => i.pinned).map((i) => i.title)
    expect(pinned).toHaveLength(3)
    expect(pinned).toEqual([`${tag} pin-a`, `${tag} pin-b`, `${tag} pin-c`])
    // the older pinned notice from the first test is now the fourth: in the normal list, not marked
    expect(items.find((i) => i.title === `${tag} pinned-old`)?.pinned).toBeUndefined()
    expect(new Set(items.map((i) => i.title)).size).toBe(items.length)
  })

  it('a year filter and the archive are not pinned', async () => {
    const year = new Date(NOW - 10 * DAY).getUTCFullYear()
    const filtered = (await listArticles('notices', { page: 1, view: 'current', year })).items
    expect(filtered.some((i) => i.pinned)).toBe(false)
    const archive = (await listArticles('notices', { page: 1, view: 'archive' })).items
    expect(archive.some((i) => i.pinned)).toBe(false)
  })

  it('a pin that ends drops back by itself on the next read: unpinning later needs no edit', async () => {
    const id = await notice('soon-ends', 3, { pinToTop: true, pinUntil: iso(Date.now() + 2500) })
    expect((await page1()).find((i) => i.id === id)?.pinned).toBe(true)
    await new Promise((r) => setTimeout(r, 2800))
    expect((await page1()).find((i) => i.id === id)?.pinned).toBeUndefined()
  })
})

describe('pinned notices on the home page box', () => {
  it('come first, flagged, and the box keeps its number of rows', async () => {
    const feeds = await homeFeeds([
      { id: 'notices', title: 'Notices', viewAllHref: '/notices', items: [] },
      { id: 'jobs', title: 'Jobs', viewAllHref: '/jobs', items: [] },
      { id: 'tenders', title: 'Tenders', viewAllHref: '/tenders', items: [] },
    ])
    const notices = feeds.find((f) => f.id === 'notices')!
    expect(notices.items.length).toBeLessThanOrEqual(5)
    expect(notices.items[0]!.pinned).toBe(true)
    expect(notices.items.filter((i) => i.pinned).length).toBeLessThanOrEqual(3)
  })
})
