/**
 * Three invented faculty articles for the preview data (ADR-0039): two in English and one in Urdu, each by a Sample person who
 * has a department, so `/articles`, an article page, an Urdu article page and the department and person lists have something
 * to show and to test. They go through the same receiver as a real article from the portal (`applyArticleMessage`), so the
 * rules are the real ones. Idempotent: the portal numbers are fixed, a second run changes nothing. The authors are Sample
 * people, so every page says Sample; none of the text is a statement about the university.
 */
import type { Payload } from 'payload'

import { applyArticleMessage } from '../src/modules/articleReceiver/applyArticle'
import { parseMarkup } from '../src/modules/portal/articles/markup'

const EN_1 = '## A sample article\n\nThis is invented text for layout testing. It has **bold words**, a [link](https://example.org/sample), a list and a quote.\n\n- first point\n- second point\n\n> A quotation, to see how it looks.\n\n### A smaller heading\n\n1. one\n2. two'
const EN_2 = 'A second invented article, shorter, with one paragraph and one list.\n\n- apples\n- oranges'
const UR_1 = '## ایک نمونہ مضمون\n\nیہ صرف ترتیب جانچنے کے لیے گھڑا ہوا متن ہے۔ اس میں **موٹے الفاظ**، ایک [لنک](https://example.org/sample) اور فہرست ہے۔\n\n- پہلی بات\n- دوسری بات\n\n> ایک اقتباس۔'

const ARTICLES = [
  { portalId: '5a3f0000-0000-4000-8000-000000000001', slug: 'sample-article-research', title: 'A sample article about research', summary: 'Invented text for layout testing: what a faculty article looks like on the list and on its own page.', body: EN_1, language: 'en', topic: 'research', keywords: ['sample', 'layout'], approvedAt: '2026-12-01T08:00:00.000Z' },
  { portalId: '5a3f0000-0000-4000-8000-000000000002', slug: 'sample-article-health', title: 'A second sample article, about health', summary: 'A shorter invented article by another sample author.', body: EN_2, language: 'en', topic: 'health', keywords: ['sample'], approvedAt: '2026-11-20T08:00:00.000Z' },
  { portalId: '5a3f0000-0000-4000-8000-000000000003', slug: 'sample-article-urdu', title: 'اردو میں ایک نمونہ مضمون', summary: 'ترتیب جانچنے کے لیے گھڑا ہوا اردو مضمون۔', body: UR_1, language: 'ur', topic: 'culture', keywords: ['نمونہ'], approvedAt: '2026-11-10T08:00:00.000Z' },
] as const

export async function applySampleArticles(payload: Payload): Promise<{ created: number; unchanged: number; skipped: string | null }> {
  const found = await payload.find({
    collection: 'people',
    where: { and: [{ _status: { equals: 'published' } }, { department: { exists: true } }, { slug: { like: 'sample-person-' } }] },
    sort: 'slug',
    limit: 10,
    pagination: false,
    draft: false,
    depth: 0,
    overrideAccess: true,
  })
  const authors = (found.docs as unknown as { slug: string }[]).map((d) => d.slug)
  if (authors.length === 0) return { created: 0, unchanged: 0, skipped: 'no Sample person with a department' }
  let created = 0
  let unchanged = 0
  for (const [i, a] of ARTICLES.entries()) {
    const result = await applyArticleMessage(payload, {
      kind: 'article', action: 'publish', portalId: a.portalId, slug: a.slug, subject: authors[i % authors.length], title: a.title, summary: a.summary, body: a.body, blocks: parseMarkup(a.body),
      language: a.language, topic: a.topic, readingMinutes: 1, keywords: [...a.keywords], department: 'Sample', approvedAt: a.approvedAt,
    })
    if (result.ok && result.changed) created++
    else if (result.ok) unchanged++
  }
  return { created, unchanged, skipped: null }
}
