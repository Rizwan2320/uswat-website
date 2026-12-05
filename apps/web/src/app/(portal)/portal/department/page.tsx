import { notFound, redirect } from 'next/navigation'

import Link from 'next/link'

import { COPY } from '@/modules/portal/copy'
import { myDepartmentService } from '@/modules/portal/departments/wiring'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.departments.mineTitle }

const C = COPY.departments

export default async function MyDepartmentPage() {
  const { email } = await requirePortalPage('/portal/department')
  const r = await myDepartmentService('/portal/department').mine()
  if (!r.ok) {
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  return (
    <Shell email={email} wide>
      <h1>{r.name} {r.sample ? <span className="portal-sample">{C.sampleBadge}</span> : null}</h1>
      <p>{C.mineIntro}</p>
      <p><Link className="portal-link" href="/portal/department/invite" data-testid="invite-link">{COPY.home.headInviteLink}</Link></p>
      <p><Link className="portal-link" href="/portal/department/review" data-testid="review-link">{COPY.accessReview.link}</Link></p>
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
            </li>
          ))}
        </ul>
      )}
    </Shell>
  )
}
