'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { COPY } from '../copy'
import { useHydrated } from '../useHydrated'
import { submitAccessReview } from './actions'
import { NOTE_MAX, type Decision } from './types'

const C = COPY.accessReview

export type PersonView = { id: string; name: string; state: string; roles: string; delegations: string; passkeys: number; lastSignIn: string }

/** One answer per person, then send. The server checks everything again; this only shows what is missing. */
export default function ReviewForm({ people, fresh }: { people: PersonView[]; fresh: boolean }) {
  const router = useRouter()
  const hydrated = useHydrated() // answers typed or chosen before the page is ready would not be known to the form's state
  const [answers, setAnswers] = useState<Record<string, { decision: Decision | null; note: string }>>({})
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const get = (id: string) => answers[id] ?? { decision: null, note: '' }
  const set = (id: string, patch: Partial<{ decision: Decision; note: string }>) => setAnswers((a) => ({ ...a, [id]: { ...get(id), ...patch } as { decision: Decision | null; note: string } }))
  const unanswered = people.filter((p) => {
    const a = get(p.id)
    return a.decision === null || (a.decision === 'flag' && a.note.trim().length === 0)
  }).length
  function send() {
    setError(null)
    start(async () => {
      try {
        const r = await submitAccessReview(people.map((p) => ({ subjectId: p.id, decision: get(p.id).decision, note: get(p.id).decision === 'flag' ? get(p.id).note : null })))
        if (r.ok) return router.refresh()
        setError(C.errors[r.error] ?? C.errors.generic)
      } catch {
        setError(C.errors.generic)
      }
    })
  }
  return (
    <form
      data-ready={hydrated ? 'true' : undefined}
      onSubmit={(e) => { e.preventDefault(); if (unanswered === 0 && fresh) send() }}
      data-testid="review-form"
    >
      {people.length === 0 ? <p data-testid="review-nobody">{C.nobody}</p> : (
        <ul className="portal-rows" data-testid="review-people">
          {people.map((p) => {
            const a = get(p.id)
            return (
              <li key={p.id} data-testid="review-person" data-subject={p.id}>
                <p className="portal-row-name">{p.name}</p>
                <dl className="portal-row-meta">
                  <dt>{C.colState}</dt><dd>{p.state}</dd>
                  <dt>{C.colRoles}</dt><dd>{p.roles}</dd>
                  <dt>{C.colDelegations}</dt><dd>{p.delegations}</dd>
                  <dt>{C.colPasskeys}</dt><dd>{p.passkeys}</dd>
                  <dt>{C.colLastSignIn}</dt><dd>{p.lastSignIn}</dd>
                </dl>
                <fieldset className="review-answer" disabled={!hydrated}>
                  <legend>{C.answerFor} {p.name}</legend>
                  <label><input type="radio" name={`answer-${p.id}`} checked={a.decision === 'keep'} onChange={() => set(p.id, { decision: 'keep' })} data-testid="answer-keep" /> {C.keep}</label>
                  <label><input type="radio" name={`answer-${p.id}`} checked={a.decision === 'flag'} onChange={() => set(p.id, { decision: 'flag' })} data-testid="answer-flag" /> {C.flag}</label>
                </fieldset>
                {a.decision === 'flag' ? (
                  <div className="portal-field">
                    <label htmlFor={`why-${p.id}`}>{C.reasonLabel}</label>
                    <textarea id={`why-${p.id}`} rows={2} maxLength={NOTE_MAX} value={a.note} onChange={(e) => set(p.id, { note: e.target.value })} data-testid="reason" aria-describedby={`why-help-${p.id}`} />
                    <p className="hint" id={`why-help-${p.id}`}>{C.reasonHelp} {a.note.length} of {NOTE_MAX}</p>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
      {fresh ? null : <div className="portal-notice" role="note" data-testid="needs-fresh">{C.needFresh} <Link className="portal-link" href="/portal/security">{C.needFreshLink}</Link></div>}
      {unanswered > 0 ? <p className="hint" data-testid="review-remaining" aria-live="polite">{C.remaining(unanswered)}</p> : null}
      <div className="portal-actions">
        <button type="submit" className="portal-btn" disabled={!hydrated || pending || unanswered > 0 || !fresh} data-testid="submit-review">{pending ? C.working : C.submit}</button>
      </div>
      {error ? <div className="portal-error" role="alert" data-testid="review-error">{error}</div> : null}
    </form>
  )
}
