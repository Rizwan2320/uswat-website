/**
 * The article message the portal sends to the public site (FP-27, ADR-0032): the same signed endpoint as people pages, told apart by
 * `kind: "article"`. Both sides import this file. The site accepts a message only through `parseArticleMessage`, an allow-list with
 * length limits; nothing outside it is ever read.
 */
import { validateBlocks, type Block } from '../articles/markup'
import { LANGUAGES, LIMITS, TOPICS, type ArticleLanguage, type ArticleTopic, type SyncSource } from '../articles/types'

export type ArticleMessage = {
  kind: 'article'
  action: 'publish' | 'unpublish'
  portalId: string
  slug: string
  /** The People slug of the author. */
  subject: string
  title: string
  summary: string
  /** The markup source the author wrote (markup-v1). The site renders `blocks`, never this. */
  body: string
  /** The validated block tree the reviewer approved. The only thing the site renders. */
  blocks: Block[]
  language: ArticleLanguage
  topic: ArticleTopic | null
  readingMinutes: number
  keywords: string[]
  department: string
  approvedAt: string
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const SLUG = /^[a-z0-9-]{1,80}$/
const SUBJECT = /^[A-Za-z0-9_-]{1,64}$/
const CONTROL = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/

export const isArticleBody = (raw: unknown): boolean => typeof raw === 'object' && raw !== null && !Array.isArray(raw) && (raw as Record<string, unknown>).kind === 'article'

export function buildArticleMessage(src: SyncSource): ArticleMessage | null {
  if (!UUID.test(src.portalId) || !SLUG.test(src.slug) || !SUBJECT.test(src.subject)) return null
  return {
    kind: 'article',
    action: src.action,
    portalId: src.portalId,
    slug: src.slug,
    subject: src.subject,
    title: src.fields.title,
    summary: src.fields.summary,
    body: src.fields.body,
    blocks: src.blocks,
    language: src.fields.language,
    topic: src.fields.topic,
    readingMinutes: src.readingMinutes,
    keywords: src.fields.keywords.slice(0, LIMITS.keywords),
    department: src.department,
    approvedAt: src.approvedAt.toISOString(),
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const KEYS = ['kind', 'action', 'portalId', 'slug', 'subject', 'title', 'summary', 'body', 'blocks', 'language', 'topic', 'readingMinutes', 'keywords', 'department', 'approvedAt']
const str = (v: unknown, min: number, max: number, multiline = false): string | null => {
  if (typeof v !== 'string') return null
  const n = [...v].length
  if (n < min || n > max) return null
  if (multiline ? CONTROL.test(v) : /[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/.test(v)) return null
  return v
}

/** The site's side: a clean message or null. Unknown keys, wrong types, over-long text and bad addresses refuse the whole message. */
export function parseArticleMessage(raw: unknown): ArticleMessage | null {
  if (!isObj(raw) || raw.kind !== 'article') return null
  if (Object.keys(raw).some((k) => !KEYS.includes(k))) return null
  if (raw.action !== 'publish' && raw.action !== 'unpublish') return null
  if (typeof raw.portalId !== 'string' || !UUID.test(raw.portalId)) return null
  if (typeof raw.slug !== 'string' || !SLUG.test(raw.slug)) return null
  if (typeof raw.subject !== 'string' || !SUBJECT.test(raw.subject)) return null
  const title = str(raw.title, 1, LIMITS.title)
  const summary = str(raw.summary, 1, LIMITS.summary)
  const body = str(raw.body, 1, LIMITS.bodyMax, true)
  const department = str(raw.department, 1, 80)
  const approvedAt = str(raw.approvedAt, 10, 40)
  if (!title || !summary || !body || !department || !approvedAt || Number.isNaN(Date.parse(approvedAt))) return null
  if (!(LANGUAGES as readonly unknown[]).includes(raw.language)) return null
  if (raw.topic !== null && !(TOPICS as readonly unknown[]).includes(raw.topic)) return null
  if (typeof raw.readingMinutes !== 'number' || !Number.isInteger(raw.readingMinutes) || raw.readingMinutes < 1 || raw.readingMinutes > 600) return null
  const blocks = validateBlocks(raw.blocks)
  if (!blocks) return null
  if (!Array.isArray(raw.keywords) || raw.keywords.length > LIMITS.keywords) return null
  const keywords: string[] = []
  for (const k of raw.keywords) {
    const v = str(k, LIMITS.keywordMin, LIMITS.keywordMax)
    if (v === null) return null
    keywords.push(v)
  }
  return { kind: 'article', action: raw.action, portalId: raw.portalId, slug: raw.slug, subject: raw.subject, title, summary, body, blocks, language: raw.language as ArticleLanguage, topic: raw.topic as ArticleTopic | null, readingMinutes: raw.readingMinutes, keywords, department, approvedAt }
}
