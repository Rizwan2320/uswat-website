import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import ArticleActions from '@/modules/portal/articles/ArticleActions'
import ArticleBlocks from '@/modules/portal/articles/ArticleBlocks'
import ArticleEditor from '@/modules/portal/articles/ArticleEditor'
import { parseMarkup } from '@/modules/portal/articles/markup'
import { authorService } from '@/modules/portal/articles/wiring'
import { COPY } from '@/modules/portal/copy'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.articles.editTitle }

const C = COPY.articles

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { email, fresh } = await requirePortalPage('/portal/articles')
  const r = await authorService('/portal/articles').open(id === 'new' ? null : id)
  if (!r.ok) {
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  const a = r.article
  // A new article needs an author who can write; an existing one can always be read by its author.
  if (!a && !r.eligibility.ok) {
    return (
      <Shell email={email} wide>
        <h1>{C.editTitleNew}</h1>
        <div className="portal-notice" role="note" data-testid="cannot-write">{C.cannotWrite[r.eligibility.reason]}</div>
        <p><Link className="portal-link" href="/portal/articles">{C.back}</Link></p>
      </Shell>
    )
  }
  // The latest decision, when it asked for changes: the comments sit under the version that was reviewed (kept as sent), not the draft being edited.
  const hist = a ? await authorService('/portal/articles').history(a.id) : null
  const h = hist && hist.ok ? hist.history : null
  const lastReview = h?.reviews[0]
  const reviewed = a && a.status === 'draft' && lastReview?.decision === 'changes-requested' ? h?.versions.find((v) => v.rev === lastReview.rev) ?? null : null
  const reviewedBlocks = reviewed ? parseMarkup(reviewed.body) : []
  const live = !!a?.published && a.published.unpublishedAt === null
  const can = [
    ...(a?.status === 'submitted' ? (['withdraw'] as const) : []),
    ...(a && a.status === 'draft' && !a.published ? (['delete'] as const) : []),
    ...(live ? (['unpublish'] as const) : []),
    ...(a?.published && a.published.sync !== 'sent' && a.published.sync !== 'off' ? (['resend'] as const) : []),
  ]
  return (
    <Shell email={email} wide>
      <h1>{a ? C.editTitle : C.editTitleNew} <span className="portal-sample">{C.sampleBadge}</span></h1>
      <p>{C.editIntro}</p>
      {a?.reviewNote && a.status === 'draft' ? (
        <section className="portal-card" aria-labelledby="returned-title" data-testid="review-note">
          <h2 id="returned-title" style={{ marginTop: 0 }}>{C.returnedTitle}</h2>
          <p dir="auto" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginBottom: 0 }}>{a.reviewNote}</p>
        </section>
      ) : null}
      {reviewed && lastReview && lastReview.comments.length > 0 ? (
        <section className="portal-card" aria-labelledby="feedback-title" data-testid="review-comments">
          <h2 id="feedback-title" style={{ marginTop: 0 }}>{C.feedbackTitle}</h2>
          <p className="hint">{C.feedbackIntro}</p>
          <div lang={reviewed && a?.language === 'ur' ? 'ur' : undefined} dir={a?.language === 'ur' ? 'rtl' : undefined}>
            <ArticleBlocks
              blocks={reviewedBlocks}
              headingOffset={1}
              after={(i) => {
                const mine = lastReview.comments.filter((c) => c.block === i)
                return mine.length === 0 ? null : (
                  <>
                    {mine.map((c, j) => (
                      <div key={j} className="author-comment" data-testid={`author-comment-${i}-${j}`}>
                        <strong><bdi lang="en">{C.commentsOn}</bdi></strong>
                        <span dir="auto">{c.text}</span>
                      </div>
                    ))}
                  </>
                )
              }}
            />
          </div>
        </section>
      ) : null}
      {a && h && h.versions.length > 0 ? <p><Link className="portal-link" href={`/portal/articles/${a.id}/history`} data-testid="history-link">{C.history.link}</Link></p> : null}
      {a?.published ? (
        <dl className="portal-fixed">
          <dt>{C.publicAddress}</dt><dd>{a.published.slug}</dd>
          <dt>{C.colState}</dt><dd>{a.published.unpublishedAt ? C.states.unpublished : a.published.sync === 'sent' ? C.siteSent : a.published.sync === 'failed' ? C.siteFailed : C.siteWaiting}</dd>
        </dl>
      ) : null}
      <ArticleEditor
        key={`${a?.id ?? 'new'}-${a?.rev ?? 0}`}
        initial={{ id: a?.id ?? null, rev: a?.rev ?? null, title: a?.title ?? '', summary: a?.summary ?? '', body: a?.body ?? '', language: a?.language ?? 'en', topic: a?.topic ?? null, keywords: a?.keywords ?? [] }}
        locked={a?.status === 'submitted'}
        publishedNote={live}
      />
      {a && can.length > 0 ? <ArticleActions id={a.id} can={[...can]} fresh={fresh} /> : null}
    </Shell>
  )
}
