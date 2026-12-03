import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { quarterEnd, quarterLabel, dateLabel } from '@/modules/portal/accessReview/quarter'
import ReviewForm, { type PersonView } from '@/modules/portal/accessReview/ReviewForm'
import { headReviewService } from '@/modules/portal/accessReview/wiring'
import { COPY } from '@/modules/portal/copy'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.accessReview.title }

const C = COPY.accessReview
const D = COPY.departments

export default async function AccessReviewPage() {
  const { email, fresh } = await requirePortalPage('/portal/department/review')
  const r = await headReviewService('/portal/department/review').view()
  if (!r.ok) {
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  const people: PersonView[] = r.people.map((p) => ({
    id: p.id,
    name: p.name,
    state: D.states[p.state],
    roles: [p.head ? D.roleHead : null, p.reviewer ? D.roleReviewer : null].filter(Boolean).join(', ') || D.roleNone,
    delegations: C.delegations(p.delegationsGiven, p.delegationsReceived),
    passkeys: p.passkeys,
    lastSignIn: p.lastSignIn === null ? C.noSignIn : dateLabel(p.lastSignIn),
  }))
  const end = quarterEnd(r.quarter)
  return (
    <Shell email={email} wide>
      <p><Link className="portal-link" href="/portal/department">{C.back}</Link></p>
      <h1>{C.title} <span className="portal-sample">{C.sampleBadge}</span></h1>
      <p>{r.department}. {C.intro}</p>
      <p data-testid="review-quarter"><strong>{C.quarterLine(quarterLabel(r.quarter), end === null ? '' : dateLabel(end))}</strong></p>
      <p className="hint" data-testid="review-own">{C.ownRow}</p>
      {r.done ? (
        <div className="portal-notice" role="status" data-testid="review-done">{C.done(dateLabel(r.done.at), r.done.headName, r.done.people, r.done.flagged)}</div>
      ) : (
        <ReviewForm people={people} fresh={fresh} />
      )}
    </Shell>
  )
}
