import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Where } from 'payload'

import { TOPICS, type ArticleTopic } from '@/modules/portal/articles/types'

import { str, type Doc } from '../organisation/shape'

import { PER_PAGE, type FacultyParams } from './params'
import { toCard, toView, type ArticleCard, type ArticleView } from './shape'

/**
 * Public reads for faculty articles. Made without a user, so the collection's own rule applies: published rows only.
 * Lists are cached 300 s under `list:articles`, and the receiver revalidates that tag (and the paths) on every change,
 * so a taken-down article leaves the list at once. The author is read at depth 2 so the author's department comes with it.
 */
const REVALIDATE_SECONDS = 300
const TAG = 'list:articles'
const published: Where = { and: [{ status: { equals: 'published' } }, { hiddenOnSite: { not_equals: true } }] }
const read = { collection: 'articles', draft: false, overrideAccess: false, depth: 2 } as const

export type FacultyListing = { items: ArticleCard[]; page: number; totalPages: number; totalDocs: number; unknownFilter: boolean }
export type FilterChoices = { departments: { slug: string; name: string }[]; topics: { value: ArticleTopic; count: number }[] }

async function idOf(collection: 'departments' | 'people', slug: string): Promise<number | string | null> {
  const payload = await getPayload({ config: configPromise })
  const res = await payload.find({ collection, where: { slug: { equals: slug } }, draft: false, overrideAccess: false, depth: 0, limit: 1, pagination: false, select: { slug: true } as never })
  return (res.docs[0] as Doc | undefined)?.id ?? null
}

/** The people (as ids) whose department is this one. A department with no published people has no articles. */
async function authorsIn(departmentId: number | string): Promise<(number | string)[]> {
  const payload = await getPayload({ config: configPromise })
  const res = await payload.find({ collection: 'people', where: { department: { equals: departmentId } }, draft: false, overrideAccess: false, depth: 0, limit: 2000, pagination: false, select: { id: true } as never })
  return (res.docs as unknown as Doc[]).map((d) => d.id)
}

async function listUncached(p: FacultyParams): Promise<FacultyListing> {
  const payload = await getPayload({ config: configPromise })
  const and: Where[] = [published]
  if (p.topic) and.push({ topic: { equals: p.topic } })
  if (p.author) {
    const id = await idOf('people', p.author)
    if (id === null) return { items: [], page: 1, totalPages: 1, totalDocs: 0, unknownFilter: true }
    and.push({ author: { equals: id } })
  }
  if (p.department) {
    const id = await idOf('departments', p.department)
    if (id === null) return { items: [], page: 1, totalPages: 1, totalDocs: 0, unknownFilter: true }
    const ids = await authorsIn(id)
    if (!ids.length) return { items: [], page: 1, totalPages: 1, totalDocs: 0, unknownFilter: false }
    and.push({ author: { in: ids } })
  }
  const res = await payload.find({ ...read, limit: PER_PAGE, page: p.page, sort: ['-approvedAt', '-id'], where: { and } })
  return {
    items: (res.docs as unknown as Doc[]).flatMap((d) => toCard(d) ?? []),
    page: res.page ?? p.page,
    totalPages: res.totalPages ?? 1,
    totalDocs: res.totalDocs ?? 0,
    unknownFilter: false,
  }
}

export const listFacultyArticles = (p: FacultyParams): Promise<FacultyListing> =>
  unstable_cache(listUncached, ['faculty-articles', 'list', p.department ?? '', p.topic ?? '', p.author ?? '', String(p.page)], { revalidate: REVALIDATE_SECONDS, tags: [TAG] })(p)

/** One published article by address. A taken-down, unknown or undrawable row is null (the page answers 404). */
async function oneUncached(slug: string): Promise<ArticleView | null> {
  const payload = await getPayload({ config: configPromise })
  const res = await payload.find({ ...read, where: { and: [published, { slug: { equals: slug } }] }, limit: 1, pagination: false })
  return res.docs[0] ? toView(res.docs[0] as unknown as Doc) : null
}
export const getFacultyArticle = (slug: string): Promise<ArticleView | null> =>
  unstable_cache(oneUncached, ['faculty-articles', 'one', slug], { revalidate: REVALIDATE_SECONDS, tags: [TAG, `article:${slug}`] })(slug)

/** What the filter form offers: the departments and topics that have at least one published article. */
async function choicesUncached(): Promise<FilterChoices> {
  const payload = await getPayload({ config: configPromise })
  const res = await payload.find({ ...read, limit: 2000, pagination: false, where: published, sort: '-approvedAt' })
  const cards = (res.docs as unknown as Doc[]).flatMap((d) => toCard(d) ?? [])
  const depts = new Map<string, string>()
  const counts = new Map<ArticleTopic, number>()
  for (const c of cards) {
    if (c.departmentSlug && c.departmentName) depts.set(c.departmentSlug, c.departmentName)
    if (c.topic) counts.set(c.topic, (counts.get(c.topic) ?? 0) + 1)
  }
  return {
    departments: [...depts].map(([slug, name]) => ({ slug, name })).sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })),
    topics: TOPICS.filter((t) => counts.has(t)).map((value) => ({ value, count: counts.get(value)! })),
  }
}
export const filterChoices = (): Promise<FilterChoices> => unstable_cache(choicesUncached, ['faculty-articles', 'choices'], { revalidate: REVALIDATE_SECONDS, tags: [TAG] })()

/** The newest few by one author or in one department, for the person and department pages (PR 3). */
async function recentUncached(kind: 'author' | 'department', slug: string, limit: number): Promise<{ items: ArticleCard[]; total: number }> {
  const payload = await getPayload({ config: configPromise })
  const and: Where[] = [published]
  const id = await idOf(kind === 'author' ? 'people' : 'departments', slug)
  if (id === null) return { items: [], total: 0 }
  if (kind === 'author') and.push({ author: { equals: id } })
  else {
    const ids = await authorsIn(id)
    if (!ids.length) return { items: [], total: 0 }
    and.push({ author: { in: ids } })
  }
  const res = await payload.find({ ...read, limit, page: 1, sort: ['-approvedAt', '-id'], where: { and } })
  return { items: (res.docs as unknown as Doc[]).flatMap((d) => toCard(d) ?? []), total: res.totalDocs ?? 0 }
}
export const recentArticles = (kind: 'author' | 'department', slug: string, limit = 3) =>
  unstable_cache(recentUncached, ['faculty-articles', 'recent', kind, slug, String(limit)], { revalidate: REVALIDATE_SECONDS, tags: [TAG] })(kind, slug, limit)

/** The few articles for the home page band: pinned ones first (newest first), then the newest others. Hidden and taken-down rows are never here.
    An unreachable database is an empty list, never a broken home page. */
async function latestUncached(limit: number): Promise<ArticleCard[]> {
  try {
    const payload = await getPayload({ config: configPromise })
    const pinnedRes = await payload.find({ ...read, limit, page: 1, sort: ['-approvedAt', '-id'], where: { and: [...(published.and ?? []), { pinnedToHome: { equals: true } }] } })
    const pinned = (pinnedRes.docs as unknown as Doc[]).flatMap((d) => toCard(d) ?? [])
    if (pinned.length >= limit) return pinned.slice(0, limit)
    const rest = await payload.find({ ...read, limit: limit, page: 1, sort: ['-approvedAt', '-id'], where: { and: [...(published.and ?? []), { pinnedToHome: { not_equals: true } }] } })
    const others = (rest.docs as unknown as Doc[]).flatMap((d) => toCard(d) ?? [])
    return [...pinned, ...others].slice(0, limit)
  } catch {
    return []
  }
}
export const latestArticles = (limit = 3): Promise<ArticleCard[]> =>
  unstable_cache(latestUncached, ['faculty-articles', 'latest', String(limit)], { revalidate: REVALIDATE_SECONDS, tags: [TAG] })(limit)

/** Slugs to prebuild: the newest few. Empty if the database cannot be reached at build time. */
export async function newestFacultySlugs(): Promise<{ slug: string }[]> {
  try {
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({ collection: 'articles', draft: false, overrideAccess: false, depth: 0, limit: 20, pagination: false, sort: ['-approvedAt', '-id'], where: published, select: { slug: true } as never })
    return (res.docs as unknown as Doc[]).flatMap((d) => (str(d.slug) ? [{ slug: str(d.slug)! }] : []))
  } catch {
    return []
  }
}

