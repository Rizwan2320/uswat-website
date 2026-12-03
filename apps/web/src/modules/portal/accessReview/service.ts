/**
 * The chair's quarterly access review (FP-30, ADR-0034). Free of Next and PostgreSQL.
 * The head is taken from the session; the request carries only the answers. The department is never in the request.
 * The review changes nobody's access: it records what the head saw and answered.
 */
import { checkAnswers } from './rules'
import { quarterOf } from './quarter'
import type { AccessReviewStore, DoneSummary, FlaggedPerson, ReviewPerson } from './types'

export type Actor = { id: string; fresh: boolean; hasPasskey?: boolean }
type Gate = { ok: false; error: 'session' | 'unavailable' }
export type ViewResult = { ok: true; department: string; sample: boolean; quarter: string; people: ReviewPerson[]; done: DoneSummary | null } | Gate
export type SubmitResult = { ok: true } | Gate | { ok: false; error: 'fresh' | 'invalid' | 'incomplete' | 'unknown' | 'duplicate' | 'note' | 'already' | 'changed' }
export type StatusResult = { ok: true; quarter: string; done: Map<string, DoneSummary> } | Gate
export type FlaggedResult = { ok: true; quarter: string; done: DoneSummary | null; flagged: FlaggedPerson[] } | Gate

export function createAccessReviewService(deps: { store: AccessReviewStore; getActor: () => Promise<Actor | null>; now?: () => number }) {
  const now = deps.now ?? Date.now
  async function head(): Promise<Actor | Gate> {
    const me = await deps.getActor()
    return me ?? { ok: false, error: 'session' }
  }
  async function registrar(): Promise<Actor | Gate> {
    const me = await deps.getActor()
    if (!me) return { ok: false, error: 'session' }
    if (me.hasPasskey === false || !(await deps.store.isVerifier(me.id))) return { ok: false, error: 'unavailable' }
    return me
  }
  return {
    async view(): Promise<ViewResult> {
      const me = await head()
      if ('ok' in me) return me
      const t = now()
      const quarter = quarterOf(t)
      const d = await deps.store.forHead(me.id, quarter, t)
      return d ? { ok: true, quarter, ...d } : { ok: false, error: 'unavailable' }
    },

    async submit(input: unknown): Promise<SubmitResult> {
      const me = await head()
      if ('ok' in me) return me
      const t = now()
      const quarter = quarterOf(t)
      const d = await deps.store.forHead(me.id, quarter, t)
      if (!d) return { ok: false, error: 'unavailable' }
      if (d.done) return { ok: false, error: 'already' }
      const checked = checkAnswers(input, d.people.map((p) => p.id))
      if (!checked.ok) return { ok: false, error: checked.error }
      if (!me.fresh) return { ok: false, error: 'fresh' }
      const r = await deps.store.submit(me.id, quarter, checked.answers, t)
      if (r === 'ok') return { ok: true }
      if (r === 'forbidden') return { ok: false, error: 'unavailable' }
      return { ok: false, error: r }
    },

    /** For the Registrar: which departments have done this quarter's review. */
    async status(): Promise<StatusResult> {
      const me = await registrar()
      if ('ok' in me) return me
      const quarter = quarterOf(now())
      return { ok: true, quarter, done: await deps.store.doneByDepartment(quarter) }
    },

    /** For the Registrar: one department's review this quarter and the people the head flagged. */
    async flagged(departmentName: string): Promise<FlaggedResult> {
      const me = await registrar()
      if ('ok' in me) return me
      const quarter = quarterOf(now())
      const done = (await deps.store.doneByDepartment(quarter)).get(departmentName.toLowerCase()) ?? null
      return { ok: true, quarter, done, flagged: done ? await deps.store.flagged(departmentName, quarter) : [] }
    },
  }
}
