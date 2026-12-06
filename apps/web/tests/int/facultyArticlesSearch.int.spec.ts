// @vitest-environment node
/**
 * Faculty articles in site search (ADR-0037, ADR-0039; prediction ART-SURF-a): a published article is found by words from its
 * summary and blocks, its hit links to /articles/{slug}, words only in the raw `body` are not searchable, a taken-down article
 * leaves the index at once, and a new publish brings it back. Sample records only.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), unstable_cache: (fn: unknown) => fn }))

import { applyArticleMessage } from '../../src/modules/articleReceiver/applyArticle'
import { parseMarkup } from '../../src/modules/portal/articles/markup'
import type { ArticleMessage } from '../../src/modules/portal/bridge/articleContract'
import { searchSite } from '../../src/site/search/queries'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

let payload: Payload
const tag = uniq('artsrch').replace(/[^a-z0-9]/gi, '')
const author = uniq('srch-author')

async function makeAuthor() {
  const admin = await makeUser(payload, 'platformAdmin', ['Registrar'])
  const closer = await makeUser(payload, 'platformAdmin', ['Registrar'])
  const rec = (await payload.create({ collection: 'people', draft: true, data: { name: 'Search Author', slug: author, designation: 'Lecturer', governance: { ownerOffice: 'Registrar', source: 'https://sample.invalid/s' } } as never, ...as(admin) })) as unknown as { id: number }
  const step = (d: Record<string, unknown>, who = admin) => payload.update({ collection: 'people', id: rec.id, draft: true, data: d as never, ...as(who) })
  await step({ governance: { status: 'in_review' } })
  await step({ governance: { status: 'approved', verificationStatus: 'verified', reviewDueAt: '2027-12-31T00:00:00.000Z' } }, closer)
  await payload.update({ collection: 'people', id: rec.id, data: { _status: 'published' } as never, ...as(closer) })
}

const BODY = `Paragraph with the word ${tag}blockword inside.`
const msg: ArticleMessage = {
  kind: 'article', action: 'publish', portalId: crypto.randomUUID(), slug: `${tag}-article`, subject: author, title: `${tag} searchable article`, summary: `Summary has ${tag}summaryword.`,
  body: `${BODY}\n\n${tag}onlyinbody`, blocks: parseMarkup(BODY), language: 'en', topic: 'research', readingMinutes: 1, keywords: [], department: 'DCST', approvedAt: '2026-12-05T08:00:00.000Z',
}
const entries = async () => (await payload.find({ collection: 'search', where: { and: [{ 'doc.relationTo': { equals: 'articles' } }, { slug: { equals: msg.slug } }] }, depth: 0, limit: 5, overrideAccess: true })).docs as unknown as Record<string, any>[]

beforeAll(async () => {
  payload = await getTestPayload()
  await makeAuthor()
  expect(await applyArticleMessage(payload, msg)).toMatchObject({ ok: true, changed: true })
}, 120_000)

describe('faculty articles in site search', () => {
  it('has one index entry with the title and the address name (the words are hidden from every response; they are tested through the search below)', async () => {
    const found = await entries()
    expect(found).toHaveLength(1)
    expect(found[0]).toMatchObject({ slug: msg.slug, title: msg.title })
    expect(found[0]).not.toHaveProperty('bodyText')
  })

  it('is found by a word in the title, in a block, and in the summary, and the hit links to the article page', async () => {
    for (const q of [`${tag} searchable`, `${tag}blockword`, `${tag}summaryword`]) {
      const found = await searchSite({ q, page: 1 })
      const hit = found.hits.find((h) => h.href === `/articles/${msg.slug}`)
      expect(hit, q).toBeTruthy()
      expect(hit?.type).toBe('Article')
    }
    expect((await searchSite({ q: `${tag}onlyinbody`, page: 1 })).hits.find((h) => h.href === `/articles/${msg.slug}`)).toBeUndefined()
  })

  it('the Articles filter returns it', async () => {
    const found = await searchSite({ q: `${tag}blockword`, page: 1, type: 'articles' })
    expect(found.hits.map((h) => h.href)).toContain(`/articles/${msg.slug}`)
  })

  it('a taken-down article leaves the index at once, and a new publish brings it back', async () => {
    expect(await applyArticleMessage(payload, { ...msg, action: 'unpublish' })).toMatchObject({ ok: true, changed: true })
    expect(await entries()).toHaveLength(0)
    expect((await searchSite({ q: `${tag}blockword`, page: 1 })).hits.find((h) => h.href === `/articles/${msg.slug}`)).toBeUndefined()
    expect(await applyArticleMessage(payload, msg)).toMatchObject({ ok: true, changed: true })
    expect(await entries()).toHaveLength(1)
    expect((await searchSite({ q: `${tag}blockword`, page: 1 })).hits.find((h) => h.href === `/articles/${msg.slug}`)).toBeTruthy()
  })
})
