// @vitest-environment node
/**
 * Search inside the text of records, on a real database (docs/briefs/search-body-text.md, ADR-0037, prediction SEARCH-BODY-a).
 * Sample records only. The unique tag keeps these records apart from the other test files'.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import { searchSite } from '../../src/site/search/queries'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

let payload: Payload
let editor: Awaited<ReturnType<typeof makeUser>>
let approver: Awaited<ReturnType<typeof makeUser>>
const tag = uniq('body').replace(/[^a-z0-9]/gi, '').toLowerCase()
const rich = (t: string) => ({
  root: { type: 'root', format: '', indent: 0, version: 1, direction: null, children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: null, textFormat: 0, children: [{ type: 'text', version: 1, text: t, format: 0, detail: 0, mode: 'normal', style: '' }] }] },
})
const ids: Record<string, number> = {}

async function make(key: string, collection: string, data: Record<string, unknown>, publish = true): Promise<number> {
  const g = { ownerOffice: 'Registrar', source: 'https://sample.invalid/source' }
  const rec = (await payload.create({ collection: collection as never, draft: true, data: { ...data, governance: g } as never, ...as(editor) })) as unknown as { id: number }
  ids[key] = rec.id
  if (!publish) return rec.id
  const step = (u: typeof editor, governance: Record<string, unknown>) =>
    payload.update({ collection: collection as never, id: rec.id, draft: true, data: { governance } as never, ...as(u) })
  await step(editor, { status: 'in_review' })
  await step(approver, { status: 'approved', verificationStatus: 'verified' })
  await payload.update({ collection: collection as never, id: rec.id, data: { _status: 'published', governance: {} } as never, ...as(approver) })
  return rec.id
}

/** The full governed route for a content change to a live record: draft edit, review, approval, publish. */
async function editAndPublish(collection: string, id: number, data: Record<string, unknown>, locale?: 'en' | 'ur') {
  const step = (u: typeof editor, governance: Record<string, unknown>) =>
    payload.update({ collection: collection as never, id, draft: true, ...(locale ? { locale } : {}), data: { governance } as never, ...as(u) })
  await payload.update({ collection: collection as never, id, draft: true, ...(locale ? { locale } : {}), data: data as never, ...as(editor) })
  await step(editor, { status: 'in_review' })
  await step(approver, { status: 'approved', verificationStatus: 'verified' })
  await payload.update({ collection: collection as never, id, ...(locale ? { locale } : {}), data: { _status: 'published', governance: {} } as never, ...as(approver) })
}

const titles = async (q: string) => (await searchSite({ q, page: 1 })).hits.map((h) => h.title)

beforeAll(async () => {
  payload = await getTestPayload()
  editor = await makeUser(payload, 'editor', ['Registrar'])
  approver = await makeUser(payload, 'approver', ['Registrar'])
  await make('fee', 'notices', { title: `${tag} fee notice`, slug: `${tag}-fee`, excerpt: `${tag}excerptword`, body: rich(`Pay at the ${tag}bankcounter before Friday.`) })
  await make('news', 'posts', { title: `${tag} news story`, slug: `${tag}-news`, content: rich(`The ${tag}transcript office has moved.`) })
  await make('titleonly', 'notices', { title: `${tag}transcript request`, slug: `${tag}-req`, excerpt: 'Sample', body: rich('Sample') })
  await make('draft', 'notices', { title: `${tag} draft notice`, slug: `${tag}-draft`, excerpt: 'Sample', body: rich(`${tag}draftonlyword`) }, false)
  await make('page', 'pages', {
    title: `${tag} about page`,
    slug: `${tag}-about`,
    hero: { type: 'none' },
    layout: [{ blockType: 'content', columns: [{ size: 'full', richText: rich(`Our ${tag}mission is teaching.`) }] }],
  })
}, 180_000)

describe('searching inside record text', () => {
  it('finds a notice by a word in its body and by a word in its excerpt', async () => {
    expect(await titles(`${tag}bankcounter`)).toEqual([`${tag} fee notice`])
    expect(await titles(`${tag}excerptword`)).toEqual([`${tag} fee notice`])
  })
  it('finds news by its content and a page by the text of its content block', async () => {
    expect(await titles(`${tag}transcript`)).toContain(`${tag} news story`)
    expect(await titles(`${tag}mission`)).toEqual([`${tag} about page`])
  })
  it('shows a short excerpt with the word for a hit found through its text, and none for a title match', async () => {
    const found = await searchSite({ q: `${tag}bankcounter`, page: 1 })
    expect(found.hits[0]?.snippet).toContain(`${tag}bankcounter`)
    expect(found.hits[0]?.snippet?.length ?? 999).toBeLessThan(200)
    const both = await searchSite({ q: `${tag}transcript`, page: 1 })
    const byTitle = both.hits.find((h) => h.title === `${tag}transcript request`)
    expect(byTitle?.snippet ?? null).toBeNull()
    expect(both.hits.find((h) => h.title === `${tag} news story`)?.snippet).toContain(`${tag}transcript`)
  })
  it('ranks the title match above the text match for the same word', async () => {
    expect((await titles(`${tag}transcript`)).slice(0, 2)).toEqual([`${tag}transcript request`, `${tag} news story`])
  })
  it('needs every word, in the text or the title', async () => {
    expect(await titles(`${tag} bankcounter`)).toEqual([`${tag} fee notice`])
    expect(await titles(`${tag}bankcounter ${tag}nothere`)).toEqual([])
  })
  it('never finds the text of a draft that was never published', async () => {
    expect(await titles(`${tag}draftonlyword`)).toEqual([])
  })
  it('does not find a word typed into a pending draft revision of a live record, and finds it once that revision is published', async () => {
    await payload.update({ collection: 'notices', id: ids.fee, draft: true, data: { body: rich(`Pay at the ${tag}bankcounter or the ${tag}newcounter.`) } as never, ...as(editor) })
    expect(await titles(`${tag}newcounter`)).toEqual([])
    expect(await titles(`${tag}bankcounter`)).toEqual([`${tag} fee notice`]) // the live text is still what is found
    await payload.update({ collection: 'notices', id: ids.fee, draft: true, data: { governance: { status: 'in_review' } } as never, ...as(editor) })
    await payload.update({ collection: 'notices', id: ids.fee, draft: true, data: { governance: { status: 'approved', verificationStatus: 'verified' } } as never, ...as(approver) })
    await payload.update({ collection: 'notices', id: ids.fee, data: { _status: 'published', governance: {} } as never, ...as(approver) })
    expect(await titles(`${tag}newcounter`)).toEqual([`${tag} fee notice`])
  })
  it('stops finding a record once it is taken offline', async () => {
    expect(await titles(`${tag}mission`)).toEqual([`${tag} about page`])
    await payload.update({ collection: 'pages', id: ids.page, data: { _status: 'draft' } as never, ...as(approver) })
    expect(await titles(`${tag}mission`)).toEqual([])
  })
  it('finds Urdu text saved in the Urdu version, typed with Arabic letters, and keeps the English text findable', async () => {
    // Notice bodies are saved per language; the one search entry holds both.
    await editAndPublish('notices', ids.fee, { title: `${tag} اردو عنوان`, body: rich(`${tag} داخلہ کا اعلان`) }, 'ur')
    expect(await titles(`${tag} داخله كا`)).toEqual([`${tag} fee notice`]) // Arabic yeh/heh/kaf typed for the Urdu letters
    expect(await titles(`${tag}newcounter`)).toEqual([`${tag} fee notice`])
    const hit = (await searchSite({ q: 'داخله', page: 1 })).hits.find((h) => h.title === `${tag} fee notice`)
    expect(hit?.snippet).toContain('داخلہ')
  })
  it('keeps the text out of every public response: the search collection list and the cached rows carry no body', async () => {
    const res = await payload.find({ collection: 'search', overrideAccess: false, depth: 0, limit: 200, where: { slug: { like: tag } } })
    expect(res.docs.length).toBeGreaterThan(0)
    for (const d of res.docs) {
      expect(d).not.toHaveProperty('bodyText')
      expect(d).not.toHaveProperty('bodyFolded')
    }
    const hit = (await searchSite({ q: `${tag}bankcounter`, page: 1 })).hits[0]!
    expect(Object.keys(hit)).not.toContain('bodyFolded')
  })
  it('treats wildcards and short words as plain text', async () => {
    expect((await searchSite({ q: '%%%', page: 1 })).total).toBe(0)
    expect((await searchSite({ q: `${tag}_ar`, page: 1 })).hits.every((h) => !h.snippet)).toBe(true)
    expect((await searchSite({ q: 'ab', page: 1 })).hits.every((h) => !h.snippet)).toBe(true)
  })
})
