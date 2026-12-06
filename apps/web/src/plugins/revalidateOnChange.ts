/**
 * Refreshes the public site when governed content changes (slice 3w, docs/briefs/p3w-revalidation.md).
 *
 * The public pages cache their lists for a few minutes under the tags `list:{type}` and read one
 * record under `item:{type}:{id}`. Before this, only Pages, Posts, the globals and Redirects told the
 * site to refresh; a published notice or an archived job could take minutes to show. This adds one
 * `afterChange` and one `afterDelete` hook to every collection that has the `governance` group, so a
 * new governed collection is covered without anyone remembering.
 *
 * It refreshes only when it matters: the record is live now, or was live before this save (so an
 * unpublish and a delete of a live record count, a draft autosave does not). The lifecycle sweep
 * publishes through the Local API, so it runs these hooks; it archives and marks stale by writing to
 * the database directly (on purpose, to skip the workflow), so it calls `refreshPublic` itself.
 *
 * A failed refresh never fails a save. `context.disableRevalidate` switches it off (importer, seeds,
 * tests), as for Pages and Posts.
 */
import { revalidatePath, revalidateTag } from 'next/cache'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionConfig,
  Config,
  Plugin,
} from 'payload'

/** The site calls the posts collection "news" (src/site/articles/config.ts). */
const TYPE_NAME: Record<string, string> = { posts: 'news' }
export const typeName = (slug: string): string => TYPE_NAME[slug] ?? slug

/** The tags to refresh for one record. */
export const tagsFor = (slug: string, id: string | number | undefined): string[] => {
  const type = typeName(slug)
  return [
    `list:${type}`,
    ...(id === undefined || id === null ? [] : [`item:${type}:${id}`]),
    'content-sitemap',
  ]
}

const ARTICLE_PATHS = new Set(['news', 'notices', 'events', 'jobs', 'tenders'])

/**
 * The cached pages to drop for one record (journey findings F-3 and F-4, slice 3az). The tags above refresh the
 * lists and the sitemap, but a whole page is cached under its address for 5 minutes: the home page (which shows
 * the newest items), the section's list page, and the item's own page. Without this, an address opened before
 * publication kept answering 404 after the notice was published, and an unpublished or deleted notice stayed
 * linked from the home page. Only the five article types have pages of this shape.
 */
const itemPath = (base: string, itemSlug: unknown): string[] =>
  typeof itemSlug === 'string' && itemSlug !== '' ? [`${base}/${encodeURIComponent(itemSlug)}`] : []

/**
 * Pages of a record that is not an article (slice 3bm). These pages are cached under their address for 5 minutes and
 * read their record without a cache tag, so a published change waited for the timer: the first visit after it still
 * showed the old page and only the next showed the new one. A head who published a picture and looked again saw nothing.
 * The list page (where there is one) and the record's own page are dropped when the record changes.
 */
const RECORD_PAGES: Record<string, { list?: string; base: string }> = {
  departments: { list: '/academics/departments', base: '/academics/departments' },
  programmes: { list: '/academics/programmes', base: '/academics/programmes' },
  campuses: { base: '/campuses' },
  people: { list: '/people', base: '/people' },
}

/**
 * Service and information pages that are office records but live at their own fixed address, not under
 * /administration (the page's file names the record: `<PageProfileRoute slug="…" />`). Keep in step with those files.
 */
export const OFFICE_PAGE_ADDRESSES: Record<string, string> = {
  'open-day': '/open-day',
  'red-crescent-building': '/red-crescent-building',
  downloads: '/downloads',
  'research-group': '/research-group',
  'affiliated-colleges': '/academics/affiliated-colleges',
  'postgraduate-programmes': '/academics/postgraduate',
  'academic-calendar': '/academic-calendar',
  'sangota-campus': '/campuses/sangota',
  'women-campus': '/campuses/women',
  maincampus: '/campuses/main',
  'convocation-2022': '/convocation-2022',
  admissions: '/admissions',
  'merit-list': '/admissions/merit-lists',
}

const officePaths = (itemSlug: unknown): string[] => {
  const own = typeof itemSlug === 'string' ? OFFICE_PAGE_ADDRESSES[itemSlug] : undefined
  return [...itemPath('/administration', itemSlug), ...(own ? [own] : [])]
}

export const pathsFor = (slug: string, itemSlug: unknown): string[] => {
  const type = typeName(slug)
  if (type === 'offices') return officePaths(itemSlug)
  const record = RECORD_PAGES[type]
  if (record) return [...(record.list ? [record.list] : []), ...itemPath(record.base, itemSlug)]
  if (!ARTICLE_PATHS.has(type)) return []
  return ['/', `/${type}`, ...itemPath(`/${type}`, itemSlug)]
}

/**
 * Pages of one kind, all at once, for a change that shows on many of them. A programme's picture and name are on its
 * card on its department's page, and the record does not say which department page that is without a lookup.
 */
export const patternsFor = (slug: string): string[] => (typeName(slug) === 'programmes' ? ['/academics/departments/[slug]'] : [])

type Versioned = { _status?: string | null } | null | undefined

/**
 * Pure. Is this change visible to the public? Live now or live before. A collection with no draft
 * stage (no `_status`) is always live.
 */
export function affectsPublic(doc: Versioned, previousDoc: Versioned): boolean {
  const hasStages = (doc && '_status' in doc) || (previousDoc && '_status' in previousDoc)
  if (!hasStages) return true
  return doc?._status === 'published' || previousDoc?._status === 'published'
}

export const hasGovernance = (c: Pick<CollectionConfig, 'fields'>): boolean =>
  c.fields.some((f) => f.type === 'group' && 'name' in f && f.name === 'governance')

/** Tells the public site to refresh one record's lists and page. Never throws. */
export function refreshPublic(
  slug: string,
  id: string | number | undefined,
  log: { warn: (o: unknown, m: string) => void },
  itemSlug?: unknown,
): void {
  try {
    for (const tag of tagsFor(slug, id)) revalidateTag(tag, 'max')
    for (const path of pathsFor(slug, itemSlug)) revalidatePath(path)
    for (const pattern of patternsFor(slug)) revalidatePath(pattern, 'page')
  } catch (error) {
    // Outside a Next request (a script) there is nothing to refresh. Never fail the save for this.
    log.warn({ err: error, collection: slug }, 'Could not refresh the public site cache')
  }
}

export const revalidateOnChange =
  (slug: string): CollectionAfterChangeHook =>
  ({ doc, previousDoc, req: { payload, context } }) => {
    if (!context.disableRevalidate && affectsPublic(doc, previousDoc)) refreshPublic(slug, doc?.id, payload.logger, doc?.slug)
    return doc
  }

export const revalidateOnDelete =
  (slug: string): CollectionAfterDeleteHook =>
  ({ doc, id, req: { payload, context } }) => {
    if (!context.disableRevalidate && affectsPublic(doc, doc)) refreshPublic(slug, id ?? doc?.id, payload.logger, doc?.slug)
    return doc
  }

export const revalidateGoverned: Plugin = (config: Config): Config => ({
  ...config,
  collections: config.collections?.map((c) =>
    hasGovernance(c)
      ? {
          ...c,
          hooks: {
            ...c.hooks,
            afterChange: [...(c.hooks?.afterChange ?? []), revalidateOnChange(c.slug)],
            afterDelete: [...(c.hooks?.afterDelete ?? []), revalidateOnDelete(c.slug)],
          },
        }
      : c,
  ),
})
