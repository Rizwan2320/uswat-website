/**
 * What authors and deciders can do with articles (FP-27, ADR-0032). Free of Next and PostgreSQL so it is tested directly.
 * The person comes from the session only; the request carries an article id, the revision seen and the text, never a person.
 * Anything that is not the caller's, or that a decider may not see, answers 'unavailable', so the answer reveals nothing.
 */
import { checkComplete, cleanArticle, isArticleId, validateDecision, type DecisionErrors, type FieldErrors } from './rules'
import type { ArticleHistory, ArticleRow, ArticleStore, Decision, Eligibility, QueueItem, ReviewDetail } from './types'

export type Session = { id: string; fresh: boolean }
type Gate = { ok: false; error: 'session' | 'unavailable' }

export type MineResult = { ok: true; eligibility: Eligibility; articles: ArticleRow[] } | Gate
export type OneResult = { ok: true; eligibility: Eligibility; article: ArticleRow | null } | Gate
export type HistoryResult = { ok: true; article: ArticleRow; history: ArticleHistory } | Gate
export type SaveResult =
  | { ok: true; id: string; rev: number }
  | Gate
  | { ok: false; error: 'invalid'; errors: FieldErrors }
  | { ok: false; error: 'stale' | 'locked' | 'ineligible' }
export type MoveResult =
  | { ok: true }
  | Gate
  | { ok: false; error: 'invalid'; errors: FieldErrors }
  | { ok: false; error: 'stale' | 'locked' | 'fresh' }
export type RemoveResult = { ok: true } | Gate | { ok: false; error: 'published' }
export type QueueResult = { ok: true; items: QueueItem[]; kind: 'reviewer' | 'registrar' } | Gate
export type OpenResult = { ok: true; detail: ReviewDetail; kind: 'reviewer' | 'registrar' } | Gate
export type DecideResult = { ok: true; decision: Decision; articleId: string } | Gate | { ok: false; error: 'invalid'; errors: DecisionErrors } | { ok: false; error: 'fresh' | 'stale' }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function createAuthorService(deps: { store: ArticleStore; getActor: () => Promise<Session | null>; now?: () => number }) {
  const now = deps.now ?? Date.now
  return {
    async mine(): Promise<MineResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      const [eligibility, articles] = await Promise.all([deps.store.eligibility(me.id), deps.store.list(me.id)])
      return { ok: true, eligibility, articles }
    },
    /** `id` null is the blank form for a new article. */
    async open(id: unknown): Promise<OneResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      const eligibility = await deps.store.eligibility(me.id)
      if (id === null) return { ok: true, eligibility, article: null }
      if (!isArticleId(id)) return { ok: false, error: 'unavailable' }
      const article = await deps.store.get(me.id, id)
      return article ? { ok: true, eligibility, article } : { ok: false, error: 'unavailable' }
    },
    /** The versions sent and the decisions on them, for the author of the article only. */
    async history(id: unknown): Promise<HistoryResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      if (!isArticleId(id)) return { ok: false, error: 'unavailable' }
      const [article, history] = await Promise.all([deps.store.get(me.id, id), deps.store.history(me.id, id)])
      return article && history ? { ok: true, article, history } : { ok: false, error: 'unavailable' }
    },
    async save(input: unknown): Promise<SaveResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      const c = cleanArticle(input)
      if (!c.ok) return { ok: false, error: 'invalid', errors: c.errors }
      const r = await deps.store.save(me.id, c.value.id, c.value.rev, c.value.fields, now())
      if (r.ok) return { ok: true, id: r.id, rev: r.rev }
      if (r.reason === 'unavailable') return { ok: false, error: 'unavailable' }
      return { ok: false, error: r.reason }
    },
    /** Sending for review needs a finished article, checked here on the saved copy the author is submitting. */
    async submit(input: unknown): Promise<MoveResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      if (!isObj(input) || Object.keys(input).some((k) => k !== 'id' && k !== 'rev') || !isArticleId(input.id) || typeof input.rev !== 'number' || !Number.isSafeInteger(input.rev)) {
        return { ok: false, error: 'unavailable' }
      }
      const a = await deps.store.get(me.id, input.id)
      if (!a) return { ok: false, error: 'unavailable' }
      if (a.status !== 'draft') return { ok: false, error: 'locked' }
      if (a.rev !== input.rev) return { ok: false, error: 'stale' }
      const errors = checkComplete(a)
      if (Object.keys(errors).length > 0) return { ok: false, error: 'invalid', errors }
      const r = await deps.store.submit(me.id, a.id, a.rev, now())
      return r === 'ok' ? { ok: true } : r === 'unavailable' ? { ok: false, error: 'unavailable' } : { ok: false, error: r }
    },
    async withdraw(id: unknown): Promise<MoveResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      if (!isArticleId(id)) return { ok: false, error: 'unavailable' }
      const r = await deps.store.withdraw(me.id, id, now())
      return r === 'ok' ? { ok: true } : r === 'unavailable' ? { ok: false, error: 'unavailable' } : { ok: false, error: r }
    },
    async remove(id: unknown): Promise<RemoveResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      if (!isArticleId(id)) return { ok: false, error: 'unavailable' }
      const r = await deps.store.remove(me.id, id)
      return r === 'ok' ? { ok: true } : r === 'published' ? { ok: false, error: 'published' } : { ok: false, error: 'unavailable' }
    },
    /** Taking an article off the public site is the author's own call; a recent second factor is needed, as for any change to what is public. */
    async unpublish(id: unknown): Promise<MoveResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      if (!isArticleId(id)) return { ok: false, error: 'unavailable' }
      if (!me.fresh) return { ok: false, error: 'fresh' }
      const r = await deps.store.unpublish(me.id, id, now())
      return r === 'ok' ? { ok: true } : { ok: false, error: 'unavailable' }
    },
    async owns(id: unknown): Promise<boolean> {
      const me = await deps.getActor()
      return !!me && isArticleId(id) && deps.store.owns(me.id, id)
    },
  }
}

export function createDeciderService(deps: { store: ArticleStore; getActor: () => Promise<(Session & { hasPasskey?: boolean }) | null>; now?: () => number }) {
  const now = deps.now ?? Date.now
  /** A reviewer in a department, or the Registrar's office (which then sees only departments that have no reviewer). A Registrar needs a passkey. */
  async function who(): Promise<{ me: Session; kind: 'reviewer' | 'registrar' } | Gate> {
    const me = await deps.getActor()
    if (!me) return { ok: false, error: 'session' }
    const kind = await deps.store.deciderKind(me.id)
    if (!kind || (kind === 'registrar' && me.hasPasskey === false)) return { ok: false, error: 'unavailable' }
    return { me, kind }
  }
  return {
    async queue(): Promise<QueueResult> {
      const w = await who()
      if ('ok' in w) return w
      return { ok: true, kind: w.kind, items: await deps.store.queue(w.me.id) }
    },
    async open(articleId: unknown): Promise<OpenResult> {
      const w = await who()
      if ('ok' in w) return w
      if (!isArticleId(articleId)) return { ok: false, error: 'unavailable' }
      const detail = await deps.store.load(w.me.id, articleId)
      return detail ? { ok: true, kind: w.kind, detail } : { ok: false, error: 'unavailable' }
    },
    async decide(input: unknown): Promise<DecideResult> {
      const w = await who()
      if ('ok' in w) return w
      const v = validateDecision(input)
      if (!v.ok) return { ok: false, error: 'invalid', errors: v.errors }
      if (!w.me.fresh) return { ok: false, error: 'fresh' }
      const outcome = await deps.store.decide(w.me.id, v.value, now())
      if (outcome === 'forbidden') return { ok: false, error: 'unavailable' }
      if (outcome === 'stale') return { ok: false, error: 'stale' }
      if (outcome === 'invalid') return { ok: false, error: 'invalid', errors: { comments: 'block' } }
      return { ok: true, decision: v.value.decision, articleId: v.value.articleId }
    },
  }
}
