/** Faculty articles (FP-27, ADR-0032; markup in FP-28, ADR-0033). Shapes only; no I/O. Every id that identifies the person comes from the session. */
import type { Block } from './markup'

export const LANGUAGES = ['en', 'ur'] as const
export type ArticleLanguage = (typeof LANGUAGES)[number]

/** The topics an article can have (Sample list; the database holds the same list in a check constraint, migration 0023). */
export const TOPICS = ['research', 'teaching', 'community', 'environment', 'technology', 'health', 'culture', 'policy', 'students', 'other'] as const
export type ArticleTopic = (typeof TOPICS)[number]

export const LIMITS = { title: 200, summary: 400, bodyMin: 200, bodyMax: 20000, keywords: 5, keywordMin: 2, keywordMax: 40, note: 500 } as const

/** What an author types. Keywords arrive as a list. */
export type ArticleFields = { title: string; summary: string; body: string; language: ArticleLanguage; topic: ArticleTopic | null; keywords: string[] }

export type ArticleStatus = 'draft' | 'submitted'

export type Published = { slug: string; approvedAt: number; unpublishedAt: number | null; sync: 'waiting' | 'sent' | 'failed' | 'off' }

export type ArticleRow = ArticleFields & {
  id: string
  status: ArticleStatus
  rev: number
  reviewNote: string | null
  updatedAt: number
  published: Published | null
}

/** Why a person cannot write: they are not active, have no department, or are not linked to a public page. */
export type Eligibility = { ok: true; department: string } | { ok: false; reason: 'inactive' | 'no-department' | 'not-linked' }

export type SaveOutcome = { ok: true; id: string; rev: number } | { ok: false; reason: 'unavailable' | 'stale' | 'locked' | 'ineligible'; why?: Exclude<Eligibility, { ok: true }>['reason'] }
export type MoveOutcome = 'ok' | 'unavailable' | 'stale' | 'locked'

export type QueueItem = { id: string; title: string; authorName: string; department: string; language: ArticleLanguage; rev: number; submittedAt: number; fallback: boolean; republication: boolean }
/** An earlier text of the same article, for the "what changed" view: the public copy, or the version sent before this one. */
export type Baseline = { kind: 'published' | 'previous'; at: number; title: string; summary: string; body: string; topic: ArticleTopic | null }
export type ReviewDetail = QueueItem & { summary: string; body: string; topic: ArticleTopic | null; keywords: string[]; baselines: Baseline[] }

export type Decision = 'approved' | 'changes-requested'
export const DECISIONS: readonly Decision[] = ['approved', 'changes-requested']
/** A comment on one block of the revision being decided (the block's position in the tree, counted from 0). */
export type ReviewComment = { block: number; text: string }
export const COMMENT_LIMITS = { count: 10, text: 300, block: 999 } as const
export type DecideInput = { articleId: string; rev: number; decision: Decision; note: string | null; comments: ReviewComment[] }
export type DecideOutcome = 'ok' | 'forbidden' | 'stale' | 'invalid'

/** One text the author sent for review, kept as it was sent. */
export type VersionRow = { rev: number; at: number; title: string; summary: string; body: string; topic: ArticleTopic | null }
/** One decision on a sent version. */
export type ReviewRow = { rev: number; decision: Decision; note: string | null; comments: ReviewComment[]; at: number; fallback: boolean }
/** What the author may read about their article's past: versions and decisions, newest first. */
export type ArticleHistory = { versions: VersionRow[]; reviews: ReviewRow[] }

/** What the site is told about one article. The slug is fixed at the first approval. */
export type SyncSource = {
  action: 'publish' | 'unpublish'
  portalId: string
  slug: string
  subject: string
  fields: ArticleFields
  department: string
  approvedAt: Date
  /** The tree the reviewer approved (frozen at approval; derived from the body for older rows). */
  blocks: Block[]
  readingMinutes: number
}

export interface ArticleStore {
  eligibility(userId: string): Promise<Eligibility>
  list(authorId: string): Promise<ArticleRow[]>
  get(authorId: string, id: string): Promise<ArticleRow | null>
  /** The versions sent and the decisions on them (the author's own article only; otherwise null). */
  history(authorId: string, id: string): Promise<ArticleHistory | null>
  save(authorId: string, id: string | null, rev: number | null, fields: ArticleFields, now: number): Promise<SaveOutcome>
  submit(authorId: string, id: string, rev: number, now: number): Promise<MoveOutcome>
  withdraw(authorId: string, id: string, now: number): Promise<MoveOutcome>
  remove(authorId: string, id: string): Promise<'ok' | 'unavailable' | 'published'>
  unpublish(authorId: string, id: string, now: number): Promise<'ok' | 'unavailable'>
  /** 'reviewer' when the person holds the reviewer role in a department, 'registrar' when only the Registrar's office, else null. */
  deciderKind(userId: string): Promise<'reviewer' | 'registrar' | null>
  queue(userId: string): Promise<QueueItem[]>
  load(userId: string, id: string): Promise<ReviewDetail | null>
  decide(userId: string, input: DecideInput, now: number): Promise<DecideOutcome>
  /** The message for the site, or null when there is nothing waiting or the author has no linked page. */
  pendingSync(articleId: string): Promise<SyncSource | null>
  /** After a send. `ok` marks it done; a failure keeps it waiting with a short reason. */
  recordSync(articleId: string, outcome: { ok: true } | { ok: false; error: string }, now: number): Promise<void>
  /** Article ids whose message the site has not accepted yet, oldest first. */
  waiting(limit: number): Promise<string[]>
  /** Ownership check for the "send again" button. */
  owns(authorId: string, id: string): Promise<boolean>
}
