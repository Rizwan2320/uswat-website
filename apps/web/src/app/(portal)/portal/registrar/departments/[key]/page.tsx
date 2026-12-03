import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { dateLabel, quarterLabel } from '@/modules/portal/accessReview/quarter'
import { registrarReviewService } from '@/modules/portal/accessReview/wiring'
import { COPY } from '@/modules/portal/copy'
import RoleButtons from '@/modules/portal/departments/RoleButtons'
import { departmentsService } from '@/modules/portal/departments/wiring'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.departments.title }

const C = COPY.departments
const A = COPY.accessReview.registrar

export default async function DepartmentPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const { email, fresh } = await requirePortalPage('/portal/registrar')
  const r = await departmentsService('/portal/registrar').detail(key)
  if (!r.ok) {
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  const rev = await registrarReviewService('/portal/registrar').flagged(r.department.name).catch(() => null)
  return (
    <Shell email={email} wide>
      <p><Link className="portal-link" href="/portal/registrar/departments">{C.backToList}</Link></p>
      <h1>{r.department.name} {r.department.sample ? <span className="portal-sample">{C.sampleBadge}</span> : null}</h1>
      {fresh ? null : (
        <div className="portal-notice" role="note" data-testid="needs-fresh">{C.needFresh} <Link className="portal-link" href="/portal/security">{C.needFreshLink}</Link></div>
      )}
      {rev && rev.ok ? (
        <section aria-labelledby="review-h" data-testid="review-section">
          <h2 id="review-h">{COPY.accessReview.title}</h2>
          {rev.done ? (
            <>
              <p data-testid="review-status">{A.reviewed(quarterLabel(rev.quarter), dateLabel(rev.done.at), rev.done.headName, rev.done.people)}</p>
              <h3>{A.flaggedTitle}</h3>
              {rev.flagged.length === 0 ? <p data-testid="flagged-none">{A.flaggedNone}</p> : (
                <>
                  <p className="hint">{A.flaggedHint}</p>
                  <ul className="portal-rows" data-testid="flagged-people">
                    {rev.flagged.map((f) => (
                      <li key={f.name + f.note} data-testid="flagged-person">
                        <p className="portal-row-name">{f.name}</p>
                        <p data-testid="flagged-note">{f.note}</p>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <p data-testid="review-status">{A.notReviewed(quarterLabel(rev.quarter))}</p>
          )}
        </section>
      ) : null}
      <h2>{C.people}</h2>
      {r.people.length === 0 ? (
        <p data-testid="department-empty">{C.peopleNone}</p>
      ) : (
        <ul className="portal-rows" data-testid="department-people">
          {r.people.map((p) => (
            <li key={p.id} data-testid="department-person">
              <p className="portal-row-name">{p.name}</p>
              <dl className="portal-row-meta">
                <dt>{C.colState}</dt><dd data-testid="person-state">{C.states[p.state]}</dd>
                <dt>{C.colRoles}</dt><dd data-testid="person-roles">{[p.head ? C.roleHead : null, p.reviewer ? C.roleReviewer : null].filter(Boolean).join(', ') || C.roleNone}</dd>
              </dl>
              {p.state === 'left' ? null : <RoleButtons subjectId={p.id} name={p.name} head={p.head} reviewer={p.reviewer} fresh={fresh} canGrant={p.state === 'active'} />}
            </li>
          ))}
        </ul>
      )}
    </Shell>
  )
}
