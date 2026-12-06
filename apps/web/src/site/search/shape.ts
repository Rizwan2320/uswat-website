/* Pure helpers for the search page. Nothing here opens the CMS, so unit tests can use it. */
import { endedLabel } from './rank'


export const PER_PAGE = 20
export const MAX_QUERY = 100
export const MAX_PAGE = 100

/** Where each searchable collection lives on the public site (the same addresses the route map uses). */
const PATHS: Record<string, string | null> = {
  pages: null, // /{slug}
  posts: 'news',
  notices: 'notices',
  events: 'events',
  jobs: 'jobs',
  tenders: 'tenders',
  articles: 'articles',
}
const LABELS: Record<string, string> = {
  pages: 'Page',
  posts: 'News',
  notices: 'Notice',
  events: 'Event',
  jobs: 'Job',
  tenders: 'Tender',
  articles: 'Article',
  // not CMS search records: read from the people, department and programme readers and the office pages
  people: 'Person',
  departments: 'Department',
  programmes: 'Programme',
  offices: 'Office',
  sitepages: 'Page',
}

export const typeLabel = (relationTo: string) => LABELS[relationTo] ?? null

/** The public address of a hit, or null when the collection has no public page (so it is not shown as a dead link). */
export function resultHref(relationTo: string, slug: string): string | null {
  if (!slug || !(relationTo in PATHS)) return null
  const dir = PATHS[relationTo]
  return dir ? `/${dir}/${encodeURIComponent(slug)}` : `/${encodeURIComponent(slug)}`
}

/** The `?type=` filter values and the record kinds each one means. */
export const TYPE_PARAMS: Record<string, string[]> = {
  news: ['posts'],
  notices: ['notices'],
  events: ['events'],
  jobs: ['jobs'],
  tenders: ['tenders'],
  articles: ['articles'],
  pages: ['pages', 'sitepages'],
  people: ['people'],
  academics: ['departments', 'programmes'],
  offices: ['offices'],
}

/** Filter links in the order shown: the label is English chrome text (translated by the page). */
export const FILTERS: { key: string; label: string }[] = [
  { key: '', label: 'All' },
  { key: 'news', label: 'News' },
  { key: 'notices', label: 'Notices' },
  { key: 'events', label: 'Events' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'tenders', label: 'Tenders' },
  { key: 'articles', label: 'Articles' },
  { key: 'pages', label: 'Pages' },
  { key: 'people', label: 'People' },
  { key: 'academics', label: 'Academics' },
  { key: 'offices', label: 'Offices' },
]

export type SearchParams = { q: string; page: number; type?: string }

/** `?q=` and `?page=` from the address: trimmed and capped, a page outside 1 to 100 falls back to 1. */
export function parseSearchParams(sp: { q?: string | string[]; page?: string | string[]; type?: string | string[] }): SearchParams {
  const raw = Array.isArray(sp.q) ? sp.q[0] : sp.q
  const t = Array.isArray(sp.type) ? sp.type[0] : sp.type
  const q = (raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY)
  const p = Number(Array.isArray(sp.page) ? sp.page[0] : sp.page)
  const type = t && Object.prototype.hasOwnProperty.call(TYPE_PARAMS, t) ? t : undefined
  return { q, page: Number.isInteger(p) && p >= 1 && p <= MAX_PAGE ? p : 1, ...(type ? { type } : {}) }
}

export const searchHref = ({ q, page, type }: SearchParams) =>
  `/search?q=${encodeURIComponent(q)}${type ? `&type=${type}` : ''}${page > 1 ? `&page=${page}` : ''}`

export type Hit = {
  id: number | string
  title: string
  href: string
  type: string | null
  description: string | null
  /** Set when the record has ended (Closed, Ended, Archived). */
  ended: import('./rank').EndedLabel | null
  sample: boolean
  /** A stretch of the record's text with the query words, set when the words were found through the text. */
  snippet?: string | null
}

type Doc = Record<string, unknown> & { id: number | string }
const s = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

export function toHit(d: Doc): Hit | null {
  const doc = d.doc as { relationTo?: unknown } | null | undefined
  const relationTo = typeof doc?.relationTo === 'string' ? doc.relationTo : ''
  const meta = (d.meta ?? {}) as { title?: unknown; description?: unknown }
  const title = s(d.title) ?? s(meta.title)
  const href = resultHref(relationTo, s(d.slug) ?? '')
  if (!title || !href) return null
  return { id: d.id, title, href, type: typeLabel(relationTo), description: s(meta.description), ended: null, sample: false }
}

/** A search record as a row for the matching code (`rank.ts`), or null when it has no title or public page. */
export function toRow(d: Doc): import('./rank').Row | null {
  const hit = toHit(d)
  if (!hit) return null
  const doc = d.doc as { relationTo?: unknown } | null | undefined
  return {
    id: hit.id,
    type: typeof doc?.relationTo === 'string' ? doc.relationTo : '',
    href: hit.href,
    title: hit.title,
    description: hit.description,
    slug: s(d.slug) ?? '',
    ...(typeof doc === 'object' && doc && 'value' in doc && (typeof (doc as { value?: unknown }).value === 'string' || typeof (doc as { value?: unknown }).value === 'number')
      ? { docId: (doc as { value: string | number }).value }
      : {}),
  }
}

/** The row as a hit for the page. */
export const rowToHit = (r: import('./rank').Row, now: Date = new Date()): Hit => ({
  id: r.id,
  title: r.title,
  href: r.href,
  type: typeLabel(r.type),
  description: r.description,
  ended: endedLabel(r, now),
  sample: r.sample === true,
})
