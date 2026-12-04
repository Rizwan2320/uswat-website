import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import ArticleBlocks from '@/modules/portal/articles/ArticleBlocks'
import ArticleDiff from '@/modules/portal/articles/ArticleDiff'
import { diffBlocks, diffFields, hasChanges } from '@/modules/portal/articles/diff'
import { parseMarkup } from '@/modules/portal/articles/markup'
import { authorService } from '@/modules/portal/articles/wiring'
import { COPY } from '@/modules/portal/copy'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.articles.history.title }

const H = COPY.articles.history

/** The author's own article: versions sent, decisions, and what changed between them. Anything else is not found. */
export default async function ArticleHistoryPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ rev?: string }> }) {
  const { id } = await params
  const { rev } = await searchParams
  const { email } = await requirePortalPage('/portal/articles')
  const r = await authorService('/portal/articles').history(id)
  if (!r.ok) {
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  const { article: a, history } = r
  const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
  const ur = a.language === 'ur'
  const topicLabel = (t: string) => COPY.articles.topics[t as keyof typeof COPY.articles.topics] ?? t
  const versions = history.versions
  const chosenRev = rev === 'draft' ? 'draft' : Number(rev)
  const idx = chosenRev === 'draft' ? -1 : versions.findIndex((v) => v.rev === chosenRev)
  const shown = idx >= 0 ? versions[idx]! : versions[0] ?? null
  const showingDraft = chosenRev === 'draft' && a.status === 'draft'
  // Compare: the draft with the last version sent, or a version with the one sent before it.
  let from: { title: string; summary: string; body: string; topic: string | null } | null = null
  let to: { title: string; summary: string; body: string; topic: string | null } | null = null
  let heading = ''
  if (showingDraft && versions[0]) { from = versions[0]; to = a; heading = H.draftVsSent }
  else if (shown) {
    const before = versions[versions.indexOf(shown) + 1]
    to = shown
    from = before ?? null
    heading = H.sentVsBefore
  }
  const blockChanges = from && to ? diffBlocks(parseMarkup(from.body), parseMarkup(to.body)) : []
  const fieldChanges = from && to ? diffFields(from, to) : []
  const dir = ur ? ({ lang: 'ur', dir: 'rtl' } as const) : {}

  return (
    <Shell email={email} wide>
      <h1 {...dir} className="portal-article-title">{a.title || H.untitled}</h1>
      <p>{H.intro}</p>
      {versions.length === 0 ? <p data-testid="history-empty">{H.none}</p> : null}

      <section aria-labelledby="versions-title">
        <h2 id="versions-title">{H.versionsTitle}</h2>
        <ul className="portal-history-list" data-testid="versions">
          {a.status === 'draft' && versions.length > 0 ? (
            <li data-testid="version-draft">
              {showingDraft ? <strong>{H.current}</strong> : <Link className="portal-link" href={`/portal/articles/${a.id}/history?rev=draft`}>{H.current}</Link>}
            </li>
          ) : null}
          {versions.map((v) => (
            <li key={v.rev} data-testid={`version-${v.rev}`}>
              {!showingDraft && shown?.rev === v.rev ? <strong>{H.versionLine(v.rev, when.format(new Date(v.at)) + ' UTC')}</strong> : <Link className="portal-link" href={`/portal/articles/${a.id}/history?rev=${v.rev}`}>{H.versionLine(v.rev, when.format(new Date(v.at)) + ' UTC')}</Link>}
            </li>
          ))}
        </ul>
      </section>

      {versions.length > 0 ? (
        <section aria-labelledby="compare-title" data-testid="history-compare">
          <h2 id="compare-title">{H.compareTitle}</h2>
          <p>{heading}</p>
          {!from ? (
            <p data-testid="history-first">{H.firstVersion}</p>
          ) : hasChanges(blockChanges) || fieldChanges.length > 0 ? (
            <ArticleDiff fields={fieldChanges} blocks={blockChanges} topicLabel={topicLabel} rtl={ur} />
          ) : (
            <p data-testid="history-same">{H.same}</p>
          )}
          {shown && !showingDraft ? (
            <details>
              <summary>{H.readThis}</summary>
              <div {...dir}><ArticleBlocks blocks={parseMarkup(shown.body)} headingOffset={1} /></div>
            </details>
          ) : null}
        </section>
      ) : null}

      <section aria-labelledby="reviews-title">
        <h2 id="reviews-title">{H.reviewsTitle}</h2>
        {history.reviews.length === 0 ? (
          <p data-testid="reviews-none">{H.noReviews}</p>
        ) : (
          <ul className="portal-history-list" data-testid="reviews">
            {history.reviews.map((x, i) => (
              <li key={i} data-testid={`review-${i}`}>
                <strong>{x.decision === 'approved' ? H.approved : H.changes}</strong>, {when.format(new Date(x.at))} UTC{x.fallback ? ` ${H.byRegistrar}` : ''}
                {x.comments.length > 0 ? <> · {H.commentCount(x.comments.length)}</> : null}
                {x.note ? <><br /><span style={{ whiteSpace: 'pre-wrap' }}>{H.noteLabel} <bdi dir="auto">{x.note}</bdi></span></> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
      <p><Link className="portal-link" href={`/portal/articles/${a.id}`}>{H.back}</Link></p>
    </Shell>
  )
}
