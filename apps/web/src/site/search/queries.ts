import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { SEARCH_INDEX_TAG } from '@/search/dropIndex'
import { findQuickLinks, type QuickLink } from './directory'
import { rank, type Row } from './rank'
import { PER_PAGE, rowToHit, toRow, TYPE_PARAMS, type Hit, type SearchParams } from './shape'

/** Most records kept in the index. A university's published news, notices, events, jobs, tenders and pages fit well under this. */
export const MAX_INDEX = 5000

export type Found = {
  hits: Hit[]
  total: number
  totalPages: number
  page: number
  /** True when nothing matched exactly and these hits forgive small spelling slips. */
  fuzzy: boolean
  /** The folded words that were looked for (for marking them in titles). */
  words: string[]
  /** Records per `?type=` value for this query, to show next to the filter links. */
  counts: Record<string, number>
  quick: QuickLink[]
}

const EMPTY = (page: number): Found => ({ hits: [], total: 0, totalPages: 0, page, fuzzy: false, words: [], counts: {}, quick: [] })

/**
 * Every published searchable record (title, summary, address), read once and kept for five minutes or until a record
 * changes. The `search` collection holds only published records (drafts are not synced and unpublishing removes the
 * entry); no user is passed, so the collection's own read rule applies.
 */
const loadRows = unstable_cache(
  async (): Promise<Row[]> => {
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({
      collection: 'search',
      overrideAccess: false,
      depth: 0,
      limit: MAX_INDEX,
      pagination: false,
      sort: '-updatedAt',
    })
    if (res.docs.length >= MAX_INDEX) payload.logger.warn({ max: MAX_INDEX }, 'Search index is full: the oldest records are not searchable')
    return (res.docs as unknown as Record<string, unknown>[]).flatMap((d) => toRow(d as never) ?? [])
  },
  ['search-index-rows'],
  { tags: [SEARCH_INDEX_TAG], revalidate: 300 },
)

/** Matching is done in code (`rank.ts`): every word, any order, Urdu letter folding, small typos forgiven when nothing matches. */
export async function searchSite({ q, page, type }: SearchParams): Promise<Found> {
  if (!q) return EMPTY(page)
  const rows = await loadRows()
  const ranked = rank(rows, q)
  const counts: Record<string, number> = {}
  for (const [key, collection] of Object.entries(TYPE_PARAMS)) counts[key] = ranked.rows.filter((r) => r.type === collection).length
  const shown = type ? ranked.rows.filter((r) => r.type === TYPE_PARAMS[type]) : ranked.rows
  const totalPages = Math.ceil(shown.length / PER_PAGE)
  const slice = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  return {
    hits: slice.map(rowToHit),
    total: shown.length,
    totalPages,
    page,
    fuzzy: ranked.fuzzy && shown.length > 0,
    words: ranked.words,
    counts,
    quick: findQuickLinks(q),
  }
}
