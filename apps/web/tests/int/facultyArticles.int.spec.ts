// @vitest-environment node
/**
 * The public reads for faculty articles on a real database (ADR-0039, prediction ART-PAGES-a): newest first, filters by
 * department, topic and author, paging, a taken-down article gone, the department read from the author. Needs a migrated database.
 */
import { randomBytes } from 'node:crypto'

import type { Payload } from 'payload'
import sharp from 'sharp'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import type { ArticleMessage } from '../../src/modules/portal/bridge/articleContract'
import { parseMarkup } from '../../src/modules/portal/articles/markup'
import { applyArticleMessage } from '../../src/modules/articleReceiver/applyArticle'
import { PER_PAGE, parseFacultyParams } from '../../src/site/facultyArticles/params'
import { filterChoices, getFacultyArticle, latestArticles, listFacultyArticles, recentArticles } from '../../src/site/facultyArticles/queries'
import { as, getTestPayload, makeUser, system, uniq } from '../helpers/governance'

let payload: Payload
const deptSlug = uniq('art-dept').toLowerCase()
const deptName = `Department ${deptSlug}`
const inDept = uniq('art-in-dept')
const noDept = uniq('art-no-dept')
const BODY = 'A paragraph.\n\n## A heading\n\nMore text.'

async function goLive(collection: 'departments' | 'people', data: Record<string, unknown>) {
  const admin = await makeUser(payload, 'platformAdmin', ['Registrar'])
  const closer = await makeUser(payload, 'platformAdmin', ['Registrar'])
  const rec = (await payload.create({ collection, draft: true, data: { ...data, governance: { ownerOffice: 'Registrar', source: `https://${uniq('src')}.invalid/x` } } as never, ...as(admin) })) as unknown as { id: number }
  const step = (d: Record<string, unknown>, who = admin) => payload.update({ collection, id: rec.id, draft: true, data: d as never, ...as(who) })
  await step({ governance: { status: 'in_review' } })
  await step({ governance: { status: 'approved', verificationStatus: 'verified', reviewDueAt: '2027-12-31T00:00:00.000Z' } }, closer)
  await payload.update({ collection, id: rec.id, data: { _status: 'published' } as never, ...as(closer) })
  return rec.id
}

const msg = (subject: string, o: Partial<ArticleMessage> = {}): ArticleMessage => ({
  kind: 'article', action: 'publish', portalId: crypto.randomUUID(), slug: uniq('art').toLowerCase(), subject, title: 'An article', summary: 'A summary.', body: BODY, blocks: parseMarkup(BODY),
  language: 'en', topic: 'research', readingMinutes: 1, keywords: ['one'], department: 'DCST', approvedAt: '2026-12-05T08:00:00.000Z', ...o,
})
const send = async (m: ArticleMessage) => expect(await applyArticleMessage(payload, m)).toMatchObject({ ok: true })

beforeAll(async () => {
  payload = await getTestPayload()
  const dept = await goLive('departments', { name: deptName, slug: deptSlug })
  await goLive('people', { name: 'In Dept', slug: inDept, department: dept })
  await goLive('people', { name: 'No Dept', slug: noDept })
})

describe('public reads of faculty articles', () => {
  it('lists newest first by approval date, and shows the department of the author', async () => {
    await send(msg(inDept, { title: 'Oldest', approvedAt: '2026-01-01T00:00:00.000Z' }))
    await send(msg(inDept, { title: 'Newest', approvedAt: '2026-12-01T00:00:00.000Z' }))
    await send(msg(inDept, { title: 'Middle', approvedAt: '2026-06-01T00:00:00.000Z' }))
    const list = await listFacultyArticles(parseFacultyParams({ department: deptSlug }))
    expect(list.items.map((a) => a.title)).toEqual(['Newest', 'Middle', 'Oldest'])
    expect(list.items[0]).toMatchObject({ authorSlug: inDept, departmentSlug: deptSlug, departmentName: deptName })
    expect(list.totalDocs).toBe(3)
  })

  it('an article by a person with no department keeps the message text as its label and is not in the department filter', async () => {
    const m = msg(noDept, { title: 'No department article', department: 'Message label' })
    await send(m)
    const mine = await listFacultyArticles(parseFacultyParams({ author: noDept }))
    expect(mine.items).toHaveLength(1)
    expect(mine.items[0]).toMatchObject({ departmentName: 'Message label', departmentSlug: null })
    const inFilter = await listFacultyArticles(parseFacultyParams({ department: deptSlug }))
    expect(inFilter.items.map((a) => a.title)).not.toContain('No department article')
  })

  it('filters by topic and by author, and an unknown department or author is an empty list, not an error', async () => {
    await send(msg(inDept, { title: 'About health', topic: 'health' }))
    const health = await listFacultyArticles(parseFacultyParams({ department: deptSlug, topic: 'health' }))
    expect(health.items.map((a) => a.title)).toEqual(['About health'])
    const gone = await listFacultyArticles(parseFacultyParams({ department: 'no-such-department-xyz' }))
    expect(gone).toMatchObject({ items: [], totalDocs: 0, unknownFilter: true })
    const nobody = await listFacultyArticles(parseFacultyParams({ author: 'no-such-person-xyz' }))
    expect(nobody).toMatchObject({ items: [], unknownFilter: true })
  })

  it('pages at the page size', async () => {
    const author = uniq('art-pager')
    await goLive('people', { name: 'Pager', slug: author })
    for (let i = 0; i < PER_PAGE + 1; i++) await send(msg(author, { title: `Paged ${i}`, approvedAt: new Date(Date.UTC(2026, 0, 1 + i)).toISOString() }))
    const first = await listFacultyArticles(parseFacultyParams({ author }))
    expect(first).toMatchObject({ page: 1, totalPages: 2, totalDocs: PER_PAGE + 1 })
    expect(first.items).toHaveLength(PER_PAGE)
    const second = await listFacultyArticles(parseFacultyParams({ author, page: '2' }))
    expect(second.items.map((a) => a.title)).toEqual(['Paged 0'])
  })

  it('a taken-down article is gone from the list, from the filters and from its own address; a republish brings it back', async () => {
    const m = msg(inDept, { title: 'Will be taken down', topic: 'culture' })
    await send(m)
    expect((await getFacultyArticle(m.slug))?.title).toBe('Will be taken down')
    expect((await filterChoices()).topics.map((t) => t.value)).toContain('culture')
    await send({ ...m, action: 'unpublish' })
    expect(await getFacultyArticle(m.slug)).toBeNull()
    const list = await listFacultyArticles(parseFacultyParams({ department: deptSlug, topic: 'culture' }))
    expect(list.items).toEqual([])
    await send(m)
    expect((await getFacultyArticle(m.slug))?.title).toBe('Will be taken down')
  })

  it('an unknown address is null, and the article view carries blocks and keywords but not the body', async () => {
    expect(await getFacultyArticle('no-such-article-xyz')).toBeNull()
    const m = msg(inDept, { title: 'View me', body: 'MARKER-BODY-TEXT', blocks: parseMarkup('Shown text'), keywords: ['alpha', 'beta'] })
    await send(m)
    const v = (await getFacultyArticle(m.slug))!
    expect(v.keywords).toEqual(['alpha', 'beta'])
    expect(JSON.stringify(v.blocks)).toContain('Shown text')
    expect(JSON.stringify(v)).not.toContain('MARKER-BODY-TEXT')
  })

  it('the department filter choices list only departments that have a published article', async () => {
    const c = await filterChoices()
    expect(c.departments.map((d) => d.slug)).toContain(deptSlug)
  })

  it('recent articles by an author and by a department carry the total', async () => {
    const byAuthor = await recentArticles('author', inDept, 2)
    expect(byAuthor.items).toHaveLength(2)
    expect(byAuthor.total).toBeGreaterThanOrEqual(3)
    const byDept = await recentArticles('department', deptSlug, 3)
    expect(byDept.items.length).toBeGreaterThan(0)
    expect(await recentArticles('author', 'no-such-person-xyz')).toEqual({ items: [], total: 0 })
  })
})

describe('the newest articles for the home page band', () => {
  it('returns the newest first, at most the limit, and leaves out a taken-down article', async () => {
    // Far-future dates so these are the newest in the whole table, whatever other tests have added.
    const a = msg(inDept, { title: 'Band A', approvedAt: '2099-03-01T00:00:00.000Z' })
    const b = msg(inDept, { title: 'Band B', approvedAt: '2099-02-01T00:00:00.000Z' })
    const c = msg(inDept, { title: 'Band C', approvedAt: '2099-01-01T00:00:00.000Z' })
    const gone = msg(inDept, { title: 'Band gone', approvedAt: '2099-04-01T00:00:00.000Z' })
    for (const m of [a, b, c, gone]) await send(m)
    await send({ ...gone, action: 'unpublish' })
    expect((await latestArticles(3)).map((x) => x.title)).toEqual(['Band A', 'Band B', 'Band C'])
    expect((await latestArticles(2)).map((x) => x.title)).toEqual(['Band A', 'Band B'])
  })
})

describe('an article the website team hid', () => {
  it('leaves the list, the band, the author strip and its own page, and comes back when shown again', async () => {
    const m = msg(inDept, { title: 'Hidden one', approvedAt: '2100-01-01T00:00:00.000Z' })
    await send(m)
    const admin = as(await makeUser(payload, 'siteManager', ['Registrar']))
    const found = await payload.find({ collection: 'articles', where: { portalId: { equals: m.portalId } }, limit: 1, depth: 0, overrideAccess: true })
    const id = found.docs[0]!.id
    const titles = async () => (await listFacultyArticles(parseFacultyParams({ author: inDept }))).items.map((x) => x.title)
    expect((await latestArticles(1)).map((x) => x.title)).toEqual(['Hidden one'])

    await payload.update({ collection: 'articles', id, data: { hiddenOnSite: true, hiddenNote: 'Under review' } as never, ...admin })
    expect(await titles()).not.toContain('Hidden one')
    expect((await latestArticles(3)).map((x) => x.title)).not.toContain('Hidden one')
    expect((await recentArticles('author', inDept, 50)).items.map((x) => x.title)).not.toContain('Hidden one')
    expect(await getFacultyArticle(m.slug)).toBeNull()

    await payload.update({ collection: 'articles', id, data: { hiddenOnSite: false } as never, ...admin })
    expect(await titles()).toContain('Hidden one')
    expect((await latestArticles(1)).map((x) => x.title)).toEqual(['Hidden one'])
    expect(await getFacultyArticle(m.slug)).not.toBeNull()
  })
})

describe('a pinned article and an article picture', () => {
  // Nothing stays pinned after a test: later tests in this file read the band. Only this file's own rows are touched.
  const mine: string[] = []
  afterEach(async () => {
    if (mine.length === 0) return
    await payload.update({ collection: 'articles', where: { portalId: { in: mine } }, data: { pinnedToHome: false } as never, overrideAccess: true })
  })
  const media = async (extra: Record<string, unknown>) => {
    const data = await sharp(randomBytes(40 * 30 * 3), { raw: { width: 40, height: 30, channels: 3 } }).png().toBuffer()
    return (await payload.create({ collection: 'media', data: extra as never, file: { data, mimetype: 'image/png', name: `${uniq('img')}.png`, size: data.length }, ...system })) as unknown as { id: number }
  }
  const idOf = async (portalId: string) => (await payload.find({ collection: 'articles', where: { portalId: { equals: portalId } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]!.id

  it('puts pinned articles first in the band, newest pinned first, then the newest others, and never a hidden one', async () => {
    const admin = as(await makeUser(payload, 'siteManager', ['Registrar']))
    // Dates far in the future so these rows are the newest in the database, whatever else the suite created.
    const a = msg(inDept, { title: 'Newest', approvedAt: '2200-03-01T00:00:00.000Z' })
    const b = msg(inDept, { title: 'Older pinned', approvedAt: '2200-01-01T00:00:00.000Z' })
    const c = msg(inDept, { title: 'Second pinned', approvedAt: '2200-02-01T00:00:00.000Z' })
    const d = msg(inDept, { title: 'Pinned but hidden', approvedAt: '2200-04-01T00:00:00.000Z' })
    for (const m of [a, b, c, d]) {
      await send(m)
      mine.push(m.portalId)
    }
    await payload.update({ collection: 'articles', id: await idOf(b.portalId), data: { pinnedToHome: true } as never, ...admin })
    await payload.update({ collection: 'articles', id: await idOf(c.portalId), data: { pinnedToHome: true } as never, ...admin })
    await payload.update({ collection: 'articles', id: await idOf(d.portalId), data: { pinnedToHome: true, hiddenOnSite: true, hiddenNote: 'Under review' } as never, ...admin })
    const titles = (await latestArticles(3)).map((x) => x.title)
    expect(titles).toEqual(['Second pinned', 'Older pinned', 'Newest'])
    expect((await latestArticles(1)).map((x) => x.title)).toEqual(['Second pinned'])
    expect((await latestArticles(3)).map((x) => x.pinned)).toEqual([true, true, false])
  })

  it('carries the picture when its rights allow it, and drops it when they do not', async () => {
    const admin = as(await makeUser(payload, 'siteManager', ['Registrar']))
    const m = msg(inDept, { title: 'With a picture', approvedAt: '2201-01-01T00:00:00.000Z' })
    await send(m)
    const id = await idOf(m.portalId)
    const ok = await media({ alt: 'A lecture hall', rightsStatus: 'licensed' })
    await payload.update({ collection: 'articles', id, data: { picture: ok.id } as never, ...admin })
    const card = (await latestArticles(1))[0]!
    expect(card.title).toBe('With a picture')
    expect(card.picture?.alt).toBe('A lecture hall')
    expect(card.picture?.src).toMatch(/^\/|^https:\/\//)
    expect((await getFacultyArticle(m.slug))?.picture?.alt).toBe('A lecture hall')

    const blocked = await media({ alt: 'Unknown rights', rightsStatus: 'unknown' })
    await payload.update({ collection: 'articles', id, data: { picture: blocked.id } as never, ...admin })
    expect((await latestArticles(1))[0]!.picture).toBeNull()
  })
})
