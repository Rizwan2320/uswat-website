/**
 * The /articles address takes a fixed set of query parameters, so crawlers cannot make endless addresses (Addendum section 5):
 * `page`, `department` (a department slug), `topic` (one of the fixed topics) and `author` (a People slug). Anything else is
 * ignored, and a malformed value falls back to "not filtered".
 */
import { TOPICS, type ArticleTopic } from '@/modules/portal/articles/types'

export const ARTICLES_PATH = '/articles'
export const PER_PAGE = 12
export const MAX_PAGE = 500

export type FacultyParams = { page: number; department?: string; topic?: ArticleTopic; author?: string }

type Raw = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
const SLUG = /^[a-z0-9-]{1,80}$/
const PERSON = /^[A-Za-z0-9_-]{1,64}$/

export function parseFacultyParams(raw: Raw): FacultyParams {
  const page = /^\d{1,3}$/.test(one(raw.page) ?? '') ? Number(one(raw.page)) : 1
  const department = one(raw.department)
  const topic = one(raw.topic)
  const author = one(raw.author)
  return {
    page: page >= 1 && page <= MAX_PAGE ? page : 1,
    ...(department && SLUG.test(department) ? { department } : {}),
    ...(topic && (TOPICS as readonly string[]).includes(topic) ? { topic: topic as ArticleTopic } : {}),
    ...(author && PERSON.test(author) ? { author } : {}),
  }
}

/** The canonical address: only parameters that differ from the default, in a fixed order. */
export function facultyHref(p: Partial<FacultyParams>): string {
  const q = new URLSearchParams()
  if (p.department) q.set('department', p.department)
  if (p.topic) q.set('topic', p.topic)
  if (p.author) q.set('author', p.author)
  if (p.page && p.page > 1) q.set('page', String(p.page))
  const s = q.toString()
  return `${ARTICLES_PATH}${s ? `?${s}` : ''}`
}

export const articleHref = (slug: string) => `${ARTICLES_PATH}/${encodeURIComponent(slug)}`
