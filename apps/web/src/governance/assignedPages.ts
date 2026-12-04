/**
 * Pages given to a contributor (slice 3bd, docs/briefs/p3bd-accounts-menu.md).
 *
 * A contributor used to edit only drafts they created. A platform admin can now assign specific pages
 * (a department, a programme, a notice ...); the contributor then edits drafts of those pages, nothing else.
 * Pure functions, no Payload imports, so every case is a table in a unit test.
 *
 * Stored as a many-to-many relationship to nine page types. A form or the API hands back each value as
 * `{ relationTo, value }` where `value` is an id or a populated record; both are read, anything else is dropped.
 */

import { dropSamples } from './sampleRecords'

/** The page types a contributor can be given. Globals (home page content, header, footer) are not records, so they cannot be. */
export const PAGE_COLLECTIONS = [
  'departments',
  'programmes',
  'offices',
  'pages',
  'posts',
  'notices',
  'events',
  'jobs',
  'tenders',
] as const

export type PageCollection = (typeof PAGE_COLLECTIONS)[number]

export const isPageCollection = (v: unknown): v is PageCollection =>
  typeof v === 'string' && (PAGE_COLLECTIONS as readonly string[]).includes(v)

/** "departments:12": one assigned page, as a string, so a set can hold it. */
export const pageKey = (collection: string, id: string | number): string => `${collection}:${id}`

const idOf = (v: unknown): string | null => {
  if (typeof v === 'string' && v.trim() !== '') return v.trim()
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  if (typeof v === 'object' && v !== null && 'id' in v) return idOf((v as { id: unknown }).id)
  return null
}

/** The assigned pages of a user record, as unique keys. Unknown types, empty ids and other shapes are dropped. */
export function pageKeysOf(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const keys = new Set<string>()
  for (const row of value) {
    if (typeof row !== 'object' || row === null) continue
    const { relationTo, value: v } = row as { relationTo?: unknown; value?: unknown }
    const id = idOf(v)
    if (isPageCollection(relationTo) && id !== null) keys.add(pageKey(relationTo, id))
  }
  return [...keys]
}

/** The ids assigned in one collection. */
export function assignedIds(keys: readonly string[] | undefined, collection: string): string[] {
  const prefix = `${collection}:`
  return (keys ?? []).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length))
}

/** Is this record one of the assigned pages? */
export function isAssigned(
  keys: readonly string[] | undefined,
  target: { collection: string; id: string | number | null } | undefined,
): boolean {
  if (!target || target.id === null || target.id === undefined) return false
  return (keys ?? []).includes(pageKey(target.collection, target.id))
}

/** The `pages` value to store, from keys. */
export function pagesValue(
  keys: readonly string[],
): { relationTo: PageCollection; value: string }[] {
  return keys.flatMap((k) => {
    const i = k.indexOf(':')
    const c = k.slice(0, i)
    const id = k.slice(i + 1)
    return isPageCollection(c) && id ? [{ relationTo: c, value: id }] : []
  })
}

/** Which field names a page: departments, programmes and offices have `name`, the rest `title`. */
export const PAGE_TITLE_FIELD: Record<PageCollection, 'name' | 'title'> = {
  departments: 'name',
  programmes: 'name',
  offices: 'name',
  pages: 'title',
  posts: 'title',
  notices: 'title',
  events: 'title',
  jobs: 'title',
  tenders: 'title',
}

/** The heading each type gets in the dropdown, in the order they are listed. */
export const PAGE_GROUP: Record<PageCollection, string> = {
  departments: 'Departments',
  programmes: 'Programmes',
  offices: 'Offices',
  pages: 'Site pages',
  posts: 'Posts',
  notices: 'Notices',
  events: 'Events',
  jobs: 'Jobs',
  tenders: 'Tenders',
}

/** One page of each type, said in the singular, for a list of chosen pages. */
export const PAGE_KIND: Record<PageCollection, string> = {
  departments: 'Department',
  programmes: 'Programme',
  offices: 'Office',
  pages: 'Site page',
  posts: 'Post',
  notices: 'Notice',
  events: 'Event',
  jobs: 'Job',
  tenders: 'Tender',
}

export interface PageRow {
  collection: PageCollection
  id: string | number
  title: string
  /** The office word the page belongs to (its owner office), when it was read. */
  office?: string
}

export interface PageOption {
  key: string
  title: string
  group: string
}

/**
 * The dropdown: every page not yet chosen, grouped by type in a fixed order, alphabetical inside a group. A page with
 * no title yet is left out (nobody could tell it from another).
 */
export function pageOptions(rows: readonly PageRow[], chosen: readonly string[]): PageOption[] {
  const taken = new Set(chosen)
  const order = (c: PageCollection) => PAGE_COLLECTIONS.indexOf(c)
  // Real names first and alone, per kind of page: a kind with a real record leaves its Sample ones out.
  const named = rows.filter((r) => r.title.trim() !== '')
  const kept = PAGE_COLLECTIONS.flatMap((c) =>
    dropSamples(
      named.filter((r) => r.collection === c),
      (r) => r.title,
    ),
  )
  return kept
    .filter((r) => !taken.has(pageKey(r.collection, r.id)))
    .sort((a, b) =>
      a.collection === b.collection
        ? a.title.localeCompare(b.title)
        : order(a.collection) - order(b.collection),
    )
    .map((r) => ({
      key: pageKey(r.collection, r.id),
      title: r.title,
      group: PAGE_GROUP[r.collection],
    }))
}

export const withPage = (keys: readonly string[], add: string): string[] =>
  keys.includes(add) ? [...keys] : [...keys, add]

export const withoutPage = (keys: readonly string[], drop: string): string[] =>
  keys.filter((k) => k !== drop)

const officeWord = (v: unknown): string =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').toLowerCase() : ''

/**
 * Slice 3bf: a head of department may give a contributor only pages of their own offices. Returns the pages in `after`
 * that were not in `before` and whose office is not one of `scope`. Pages already given (by the IT Directorate, say) are
 * kept without being checked again, so a head can save their contributor without losing or re-approving them.
 * A page whose office is unknown counts as outside.
 */
export function addedPagesOutsideScope(
  before: readonly string[],
  after: readonly string[],
  officeByKey: Readonly<Record<string, string | undefined>>,
  scope: readonly string[],
): string[] {
  const had = new Set(before)
  const mine = new Set(scope.map(officeWord))
  return after.filter((k) => !had.has(k) && !mine.has(officeWord(officeByKey[k])))
}

/** The rows a head may choose from: those whose owner office is one of theirs. Without a scope, every row. */
export function rowsOfOffices(
  rows: readonly PageRow[],
  scope: readonly string[] | null,
): PageRow[] {
  if (scope === null) return [...rows]
  const mine = new Set(scope.map(officeWord))
  return rows.filter((r) => mine.has(officeWord(r.office)))
}
