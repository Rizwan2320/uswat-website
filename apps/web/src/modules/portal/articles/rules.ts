/** Pure rules for faculty articles: what a field may hold, the slug, and the review decision. */
import { parseMarkupDetailed } from './markup'
import { COMMENT_LIMITS, DECISIONS, LANGUAGES, LIMITS, TOPICS, type ReviewComment, type ArticleFields, type ArticleLanguage, type ArticleTopic, type DecideInput, type Decision } from './types'

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
/** Control characters (tab included, newline excepted) and the bidi-override and isolate characters. */
const CONTROL = /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/
const CONTROL_ANY = /[\u0000-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/

export const isArticleId = (v: unknown): v is string => typeof v === 'string' && ID.test(v)
const size = (s: string) => [...s].length

export type FieldCode = 'required' | 'tooShort' | 'tooLong' | 'control' | 'invalid' | 'tooMany'
export type FieldErrors = Partial<Record<'title' | 'summary' | 'body' | 'language' | 'topic' | 'keywords' | 'keys' | 'rev' | 'id', FieldCode>>

const KEYS = ['id', 'rev', 'title', 'summary', 'body', 'language', 'topic', 'keywords'] as const

export type Cleaned = { id: string | null; rev: number | null; fields: ArticleFields }
export type CleanResult = { ok: true; value: Cleaned } | { ok: false; errors: FieldErrors }

/**
 * Allow-list of exactly these keys; anything else is refused whole. A draft may be unfinished (empty fields are fine) but every field
 * is checked for length and characters. Titles and summaries are one line; the body keeps its paragraphs (blank-line separated).
 */
export function cleanArticle(input: unknown): CleanResult {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { ok: false, errors: { keys: 'invalid' } }
  const o = input as Record<string, unknown>
  if (Object.keys(o).some((k) => !(KEYS as readonly string[]).includes(k))) return { ok: false, errors: { keys: 'invalid' } }
  const errors: FieldErrors = {}

  let id: string | null = null
  if (o.id !== undefined && o.id !== null) {
    if (isArticleId(o.id)) id = o.id
    else errors.id = 'invalid'
  }
  let rev: number | null = null
  if (o.rev !== undefined && o.rev !== null) {
    if (typeof o.rev === 'number' && Number.isSafeInteger(o.rev) && o.rev >= 1) rev = o.rev
    else errors.rev = 'invalid'
  }
  if (id && rev === null) errors.rev = 'required'

  const line = (key: 'title' | 'summary', max: number): string => {
    const v = o[key]
    if (v === undefined || v === null) return ''
    if (typeof v !== 'string') { errors[key] = 'invalid'; return '' }
    const t = v.replace(/\s+/g, ' ').trim()
    if (CONTROL_ANY.test(t)) errors[key] = 'control'
    else if (size(t) > max) errors[key] = 'tooLong'
    return t
  }
  const title = line('title', LIMITS.title)
  const summary = line('summary', LIMITS.summary)

  let body = ''
  if (o.body !== undefined && o.body !== null) {
    if (typeof o.body !== 'string') errors.body = 'invalid'
    else {
      body = o.body.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
      if (CONTROL.test(body)) errors.body = 'control'
      else if (size(body) > LIMITS.bodyMax || parseMarkupDetailed(body).truncated) errors.body = 'tooLong'
    }
  }

  let language: ArticleLanguage = 'en'
  if (o.language !== undefined) {
    if ((LANGUAGES as readonly unknown[]).includes(o.language)) language = o.language as ArticleLanguage
    else errors.language = 'invalid'
  }

  let topic: ArticleTopic | null = null
  if (o.topic !== undefined && o.topic !== null && o.topic !== '') {
    if ((TOPICS as readonly unknown[]).includes(o.topic)) topic = o.topic as ArticleTopic
    else errors.topic = 'invalid'
  }

  const keywords: string[] = []
  if (o.keywords !== undefined && o.keywords !== null) {
    if (!Array.isArray(o.keywords)) errors.keywords = 'invalid'
    else {
      for (const k of o.keywords) {
        if (typeof k !== 'string') { errors.keywords = 'invalid'; break }
        const t = k.replace(/\s+/g, ' ').trim()
        if (t === '') continue
        if (CONTROL_ANY.test(t)) { errors.keywords = 'control'; break }
        if (size(t) < LIMITS.keywordMin || size(t) > LIMITS.keywordMax || /^https?:\/\//i.test(t)) { errors.keywords = 'invalid'; break }
        if (!keywords.some((x) => x.toLowerCase() === t.toLowerCase())) keywords.push(t)
      }
      if (!errors.keywords && keywords.length > LIMITS.keywords) errors.keywords = 'tooMany'
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { id, rev, fields: { title, summary, body, language, topic, keywords } } }
}

/** Sending for review needs a finished article. */
export function checkComplete(f: ArticleFields): FieldErrors {
  const e: FieldErrors = {}
  if (f.title === '') e.title = 'required'
  if (f.summary === '') e.summary = 'required'
  if (f.body === '') e.body = 'required'
  else if (size(f.body) < LIMITS.bodyMin) e.body = 'tooShort'
  if (f.topic === null) e.topic = 'required'
  return e
}

/** Keywords typed as one comma-separated line (the form's way) to a list; commas of either script split. */
export function splitKeywords(line: string): string[] {
  return line.split(/[,،;]/).map((s) => s.trim()).filter(Boolean)
}

/** A stable ASCII address: the title's Latin letters and digits, then eight characters of the article id. Urdu-only titles give "article-…". */
export function makeSlug(title: string, id: string): string {
  const base = title
    .normalize('NFKD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50)
    .replace(/-+$/, '')
  return `${base || 'article'}-${id.replace(/-/g, '').slice(0, 8)}`
}

export type DecisionErrors = Partial<Record<'articleId' | 'rev' | 'decision' | 'note' | 'comments' | 'keys', string>>
export type ValidatedDecision = { ok: true; value: DecideInput } | { ok: false; errors: DecisionErrors }

const DKEYS = ['articleId', 'rev', 'decision', 'note', 'comments'] as const

/**
 * Comments on blocks: a list of at most 10, each exactly `{ block, text }` with a whole-number block and a one-line-to-few-lines text of
 * 1 to 300 characters. Whether the block exists is checked by the store against the revision being decided.
 */
export function validateComments(v: unknown): { ok: true; value: ReviewComment[] } | { ok: false; code: 'invalid' | 'tooMany' | 'required' | 'long' | 'control' } {
  if (v === undefined || v === null) return { ok: true, value: [] }
  if (!Array.isArray(v)) return { ok: false, code: 'invalid' }
  if (v.length > COMMENT_LIMITS.count) return { ok: false, code: 'tooMany' }
  const out: ReviewComment[] = []
  for (const c of v) {
    if (typeof c !== 'object' || c === null || Array.isArray(c)) return { ok: false, code: 'invalid' }
    const o = c as Record<string, unknown>
    if (Object.keys(o).some((k) => k !== 'block' && k !== 'text')) return { ok: false, code: 'invalid' }
    if (typeof o.block !== 'number' || !Number.isSafeInteger(o.block) || o.block < 0 || o.block > COMMENT_LIMITS.block) return { ok: false, code: 'invalid' }
    if (typeof o.text !== 'string') return { ok: false, code: 'invalid' }
    const t = o.text.replace(/\r\n?/g, '\n').trim()
    if (t === '') return { ok: false, code: 'required' }
    if (CONTROL.test(t)) return { ok: false, code: 'control' }
    if (size(t) > COMMENT_LIMITS.text) return { ok: false, code: 'long' }
    out.push({ block: o.block, text: t })
  }
  return { ok: true, value: out }
}

/** As the profile review: exactly these keys; a note is required to ask for changes and must be absent to approve; comments only go with a request for changes. */
export function validateDecision(input: unknown): ValidatedDecision {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { ok: false, errors: { keys: 'not an object' } }
  const o = input as Record<string, unknown>
  if (Object.keys(o).some((k) => !(DKEYS as readonly string[]).includes(k))) return { ok: false, errors: { keys: 'unknown field' } }
  const errors: DecisionErrors = {}
  if (!isArticleId(o.articleId)) errors.articleId = 'invalid'
  if (typeof o.rev !== 'number' || !Number.isSafeInteger(o.rev) || o.rev < 1) errors.rev = 'invalid'
  const decision = o.decision as Decision
  if (!DECISIONS.includes(decision)) errors.decision = 'invalid'
  let note: string | null = null
  if (o.note !== undefined && o.note !== null && typeof o.note !== 'string') errors.note = 'invalid'
  else if (typeof o.note === 'string') {
    const t = o.note.replace(/\r\n?/g, '\n').trim()
    if (CONTROL.test(t)) errors.note = 'control'
    else if (size(t) > LIMITS.note) errors.note = 'long'
    else note = t === '' ? null : t
  }
  const cs = validateComments(o.comments)
  if (!cs.ok) errors.comments = cs.code
  if (!errors.decision) {
    if (decision === 'changes-requested' && note === null && !errors.note) errors.note = 'required'
    if (decision === 'approved' && note !== null) errors.note = 'unexpected'
    if (decision === 'approved' && cs.ok && cs.value.length > 0) errors.comments = 'unexpected'
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { articleId: o.articleId as string, rev: o.rev as number, decision, note, comments: cs.ok ? cs.value : [] } }
}
