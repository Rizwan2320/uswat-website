import Link from 'next/link'
import { redirect } from 'next/navigation'

import ArticleActions from '@/modules/portal/articles/ArticleActions'
import { authorService } from '@/modules/portal/articles/wiring'
import { stateOf } from '@/modules/portal/articles/state'
import { COPY } from '@/modules/portal/copy'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.articles.title }

const C = COPY.articles

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const { email } = await requirePortalPage('/portal/articles')
  const { sent } = await searchParams
  const r = await authorService('/portal/articles').mine()
  if (!r.ok) redirect('/portal/sign-in?reason=expired')
  const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
  return (
    <Shell email={email} wide>
      <h1>{C.title} <span className="portal-sample">{C.sampleBadge}</span></h1>
      <p>{C.intro}</p>
      {sent === '1' ? <div className="portal-notice" role="status" data-testid="sent-notice">{C.submitted}</div> : null}
      {r.eligibility.ok ? (
        <p><Link className="portal-btn" href="/portal/articles/new" data-testid="new-article">{C.newArticle}</Link></p>
      ) : (
        <div className="portal-notice" role="note" data-testid="cannot-write">{C.cannotWrite[r.eligibility.reason]}</div>
      )}
      {r.articles.length === 0 ? (
        <p data-testid="articles-empty">{C.empty}</p>
      ) : (
        <ul className="portal-rows" data-testid="articles">
          {r.articles.map((a) => {
            const state = stateOf(a)
            return (
              <li key={a.id} data-testid="article-row" data-state={state}>
                <p className="portal-row-name">
                  <Link className="portal-link portal-article-title" href={`/portal/articles/${a.id}`} lang={a.language === 'ur' ? 'ur' : undefined} dir={a.language === 'ur' ? 'rtl' : undefined}>{a.title || '—'}</Link>
                </p>
                <dl className="portal-row-meta">
                  <dt>{C.colState}</dt><dd data-testid="article-state">{C.states[state]}</dd>
                  <dt>{C.colUpdated}</dt><dd>{when.format(new Date(a.updatedAt))} UTC</dd>
                  {a.published ? <><dt>{C.publicAddress}</dt><dd>{a.published.slug}</dd></> : null}
                  {a.published ? <><dt>{C.siteSent}</dt><dd data-testid="article-sync">{a.published.sync === 'sent' ? C.siteSent : a.published.sync === 'failed' ? C.siteFailed : C.siteWaiting}</dd></> : null}
                </dl>
                {a.published && a.published.sync !== 'sent' && a.published.sync !== 'off' ? <ArticleActions id={a.id} can={['resend']} fresh /> : null}
              </li>
            )
          })}
        </ul>
      )}
    </Shell>
  )
}
