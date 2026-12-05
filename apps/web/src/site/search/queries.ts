import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { SEARCH_INDEX_TAG } from '@/search/dropIndex'
import { findQuickLinks, type QuickLink } from './directory'
import { listDepartments, listProgrammes } from '../organisation/queries'
import { listPeople } from '../people/queries'

import { MAX_INDEX } from './bodyIndex'
import { loadBodyIndex, loadBodyTexts } from './bodyMatch'
import { departmentRow, personRow, programmeRow, staticRows } from './directoryRows'
import { excerpt, foundInText, rank, type Row } from './rank'
import { queryWords } from './normalize'
import { PER_PAGE, rowToHit, toRow, TYPE_PARAMS, type Hit, type SearchParams } from './shape'

export { MAX_INDEX }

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

/** Kinds that can end: their end date and archived state come from the record's governance group. */
const ENDING = ['jobs', 'tenders', 'events', 'notices', 'posts', 'pages'] as const

type Ending = { endsAt: string | null; archived: boolean }

/** End date and archived state of every published record that has either, by `collection:id`. One light read per kind; a failure only means no labels. */
async function loadEndings(): Promise<Map<string, Ending>> {
  const payload = await getPayload({ config: configPromise })
  const out = new Map<string, Ending>()
  await Promise.all(
    ENDING.map(async (collection) => {
      try {
        const res = await payload.find({
          collection,
          draft: false,
          overrideAccess: false,
          depth: 0,
          limit: MAX_INDEX,
          pagination: false,
          select: { governance: { expireAt: true, status: true } },
          where: { or: [{ 'governance.status': { equals: 'archived' } }, { 'governance.expireAt': { exists: true } }] },
        } as never)
        for (const d of res.docs as unknown as { id: number | string; governance?: { expireAt?: string | null; status?: string | null } }[]) {
          const g = d.governance
          out.set(`${collection}:${d.id}`, { endsAt: g?.expireAt ?? null, archived: g?.status === 'archived' })
        }
      } catch (err) {
        payload.logger.warn({ err, collection }, 'Search could not read end dates; results are not labelled for this kind')
      }
    }),
  )
  return out
}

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
      // Never the record text (it can be large and is read through its own query): only what a row needs.
      select: { title: true, slug: true, meta: true, doc: true },
    } as never)
    if (res.docs.length >= MAX_INDEX) payload.logger.warn({ max: MAX_INDEX }, 'Search index is full: the oldest records are not searchable')
    const endings = await loadEndings()
    return (res.docs as unknown as Record<string, unknown>[]).flatMap((d) => {
      const row = toRow(d as never)
      if (!row) return []
      const e = row.docId !== undefined ? endings.get(`${row.type}:${row.docId}`) : undefined
      return [e ? { ...row, endsAt: e.endsAt, archived: e.archived } : row]
    })
  },
  ['search-index-rows'],
  { tags: [SEARCH_INDEX_TAG], revalidate: 300 },
)

/** People, departments, programmes and offices. The three readers are the public ones, cached under their own tags; one failing leaves the rest. */
async function loadDirectoryRows(): Promise<Row[]> {
  const [people, departments, programmes] = await Promise.all([
    listPeople().catch(() => []),
    listDepartments().catch(() => []),
    listProgrammes().catch(() => []),
  ])
  return [...people.map(personRow), ...departments.map(departmentRow), ...programmes.map(programmeRow), ...staticRows()]
}

/** Matching is done in code (`rank.ts`): every word, any order, Urdu letter folding, small typos forgiven when nothing matches. */
export async function searchSite({ q, page, type }: SearchParams): Promise<Found> {
  if (!q) return EMPTY(page)
  const now = new Date()
  const words = queryWords(q)
  const [records, directory, text] = await Promise.all([loadRows(), loadDirectoryRows(), loadBodyIndex(words)])
  const ranked = rank([...records, ...directory], q, undefined, now, text)
  const counts: Record<string, number> = {}
  for (const [key, kinds] of Object.entries(TYPE_PARAMS)) counts[key] = ranked.rows.filter((r) => kinds.includes(r.type)).length
  const shown = type ? ranked.rows.filter((r) => TYPE_PARAMS[type]!.includes(r.type)) : ranked.rows
  const totalPages = Math.ceil(shown.length / PER_PAGE)
  const slice = shown.slice((page - 1) * PER_PAGE, page * PER_PAGE)
  // Excerpts only for the hits on this page that were found through their text, from one query.
  const wanted = slice.filter((r) => r.docId !== undefined && foundInText(r, words))
  const texts = await loadBodyTexts(wanted.map((r) => r.id))
  return {
    hits: slice.map((r) => {
      const hit = rowToHit(r, now)
      const t = texts.get(r.id)
      return t ? { ...hit, snippet: excerpt(t, words) } : hit
    }),
    total: shown.length,
    totalPages,
    page,
    fuzzy: ranked.fuzzy && shown.length > 0,
    words: ranked.words,
    counts,
    quick: findQuickLinks(q),
  }
}
