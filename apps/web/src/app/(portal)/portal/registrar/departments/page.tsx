import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { dateLabel, quarterLabel } from '@/modules/portal/accessReview/quarter'
import { registrarReviewService } from '@/modules/portal/accessReview/wiring'
import { COPY } from '@/modules/portal/copy'
import { departmentsService } from '@/modules/portal/departments/wiring'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.departments.title }

const C = COPY.departments
const A = COPY.accessReview.registrar

export default async function DepartmentsPage() {
  const { email } = await requirePortalPage('/portal/registrar')
  const r = await departmentsService('/portal/registrar').overview()
  if (!r.ok) {
    // Not a Registrar looks the same as a page that does not exist.
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  // A failure to read the reviews leaves the column saying nothing rather than breaking the page.
  const reviews = await registrarReviewService('/portal/registrar').status().catch(() => null)
  const done = reviews && reviews.ok ? reviews.done : null
  return (
    <Shell email={email} wide>
      <p><Link className="portal-link" href="/portal/registrar">{C.back}</Link></p>
      <h1>{C.title} <span className="portal-sample">{C.sampleBadge}</span></h1>
      <p>{C.intro}</p>
      {r.unlisted > 0 ? <div className="portal-notice" role="note" data-testid="departments-unlisted">{C.unlisted(r.unlisted)}</div> : null}
      <div className="portal-table-wrap">
        <table className="portal-table" data-testid="departments-table">
          <thead>
            <tr><th scope="col">{C.colDepartment}</th><th scope="col">{C.colHeads}</th><th scope="col">{C.colReviewers}</th><th scope="col">{C.colActive}</th><th scope="col">{C.colWaiting}</th>{done ? <th scope="col">{A.col}{reviews && reviews.ok ? ` (${quarterLabel(reviews.quarter)})` : ''}</th> : null}<th scope="col"><span className="portal-sr-only">{C.open}</span></th></tr>
          </thead>
          <tbody>
            {r.departments.map((d) => (
              <tr key={d.key} data-testid="department-row" data-key={d.key}>
                <th scope="row">{d.name}{d.sample ? <> <span className="portal-sample">{C.sampleBadge}</span></> : null}</th>
                <td data-testid="department-heads">
                  {d.heads.length > 0 ? d.heads.map((h) => <span key={h.id}>{h.name}<br /></span>) : <span className="hint" data-testid="department-nohead">{C.noHead}</span>}
                </td>
                <td>{d.reviewers}</td>
                <td>{d.active}</td>
                <td>{d.waiting}</td>
                {done ? (() => { const x = done.get(d.name.toLowerCase()); return <td data-testid="department-review" data-done={x ? 'yes' : 'no'}>{x ? A.doneBy(dateLabel(x.at), x.headName) : <span className="hint">{A.notDone}</span>}</td> })() : null}
                <td><Link className="portal-link" href={`/portal/registrar/departments/${d.key}`} aria-label={`${C.open}: ${d.name}`}>{C.open}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Shell>
  )
}
