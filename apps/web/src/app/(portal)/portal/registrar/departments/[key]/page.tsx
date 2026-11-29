import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { COPY } from '@/modules/portal/copy'
import RoleButtons from '@/modules/portal/departments/RoleButtons'
import { departmentsService } from '@/modules/portal/departments/wiring'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.departments.title }

const C = COPY.departments

export default async function DepartmentPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  const { email, fresh } = await requirePortalPage('/portal/registrar')
  const r = await departmentsService('/portal/registrar').detail(key)
  if (!r.ok) {
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  return (
    <Shell email={email} wide>
      <p><Link className="portal-link" href="/portal/registrar/departments">{C.backToList}</Link></p>
      <h1>{r.department.name} {r.department.sample ? <span className="portal-sample">{C.sampleBadge}</span> : null}</h1>
      {fresh ? null : (
        <div className="portal-notice" role="note" data-testid="needs-fresh">{C.needFresh} <Link className="portal-link" href="/portal/security">{C.needFreshLink}</Link></div>
      )}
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
