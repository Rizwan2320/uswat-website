import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import { deciderService } from '@/modules/portal/articles/wiring'
import { COPY } from '@/modules/portal/copy'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.articleReview.title }

const C = COPY.articleReview

export default async function ArticleQueuePage({ searchParams }: { searchParams: Promise<{ decided?: string }> }) {
  const { email } = await requirePortalPage('/portal/articles/review')
  const { decided } = await searchParams
  const r = await deciderService('/portal/articles/review').queue()
  if (!r.ok) {
    // Not a decider looks the same as a page that does not exist.
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
  return (
    <Shell email={email} wide>
      <h1>{C.title} <span className="portal-sample">{C.sampleBadge}</span></h1>
      <p>{r.kind === 'registrar' ? C.introRegistrar : C.intro}</p>
      {decided === 'approved' || decided === 'changes' ? (
        <div className="portal-notice" role="status" data-testid="decided-notice">{decided === 'approved' ? C.decidedApproved : C.decidedChanges}</div>
      ) : null}
      {r.items.length === 0 ? (
        <p data-testid="queue-empty">{C.empty}</p>
      ) : (
        <div className="portal-table-wrap">
          <table className="portal-table" data-testid="queue">
            <thead>
              <tr><th scope="col">{C.colTitle}</th><th scope="col">{C.colAuthor}</th><th scope="col">{C.colDepartment}</th><th scope="col">{C.colSent}</th><th scope="col"><span className="portal-sr-only">{C.open}</span></th></tr>
            </thead>
            <tbody>
              {r.items.map((i) => (
                <tr key={i.id} data-testid="queue-row">
                  <th scope="row" className="portal-article-title" lang={i.language === 'ur' ? 'ur' : undefined} dir={i.language === 'ur' ? 'rtl' : undefined}>{i.title}{i.republication ? <span className="portal-tag">{C.newVersion}</span> : null}</th>
                  <td>{i.authorName}</td>
                  <td>{i.department}{i.fallback ? <span className="portal-tag">{C.fallbackTag}</span> : null}</td>
                  <td><time dateTime={new Date(i.submittedAt).toISOString()}>{when.format(new Date(i.submittedAt))} UTC</time></td>
                  <td><Link className="portal-link" href={`/portal/articles/review/${i.id}`} aria-label={`${C.open}: ${i.title}`}>{C.open}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  )
}
