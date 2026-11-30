import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import ArticleBlocks from '@/modules/portal/articles/ArticleBlocks'
import ArticleDecisionForm from '@/modules/portal/articles/ArticleDecisionForm'
import { countWords, parseMarkup, readingMinutes } from '@/modules/portal/articles/markup'
import { deciderService } from '@/modules/portal/articles/wiring'
import { COPY } from '@/modules/portal/copy'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.articleReview.title }

const C = COPY.articleReview

export default async function ArticleReviewDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { email, fresh } = await requirePortalPage('/portal/articles/review')
  const r = await deciderService('/portal/articles/review').open(id)
  if (!r.ok) {
    if (r.error === 'session') redirect('/portal/sign-in?reason=expired')
    notFound()
  }
  const d = r.detail
  const ur = d.language === 'ur'
  const blocks = parseMarkup(d.body)
  const words = countWords(blocks)
  const text = { lang: ur ? 'ur' : undefined, dir: ur ? ('rtl' as const) : undefined }
  return (
    <Shell email={email} wide>
      <h1 {...text} className="portal-article-title">{d.title}</h1>
      <p>{C.detailIntro}</p>
      {d.republication ? <div className="portal-notice" role="note" data-testid="republication">{C.republication}</div> : null}
      {d.fallback ? <div className="portal-notice" role="note" data-testid="fallback-note">{C.fallbackNote}</div> : null}
      <dl className="portal-fixed">
        <dt>{C.authorLabel}</dt><dd>{d.authorName}</dd>
        <dt>{C.departmentLabel}</dt><dd>{d.department}</dd>
        <dt>{C.languageLabel}</dt><dd>{COPY.articles.languages[d.language]}</dd>
        <dt>{C.topicLabel}</dt><dd>{d.topic ? COPY.articles.topics[d.topic] : '—'}</dd>
        <dt>{C.keywordsLabel}</dt><dd>{d.keywords.length > 0 ? d.keywords.join(', ') : '—'}</dd>
        <dt>{C.lengthLabel}</dt><dd>{COPY.articles.stats.words(words)} · {COPY.articles.stats.minutes(readingMinutes(words))}</dd>
      </dl>
      <section aria-labelledby="summary-title">
        <h2 id="summary-title">{C.summaryLabel}</h2>
        <p {...text} style={{ overflowWrap: 'anywhere' }} data-testid="article-summary">{d.summary}</p>
      </section>
      <section aria-labelledby="article-title">
        <h2 id="article-title">{COPY.articles.labels.body}</h2>
        <div {...text} className="portal-article-body" data-testid="article-body"><ArticleBlocks blocks={blocks} headingOffset={1} /></div>
      </section>
      <ArticleDecisionForm articleId={d.id} rev={d.rev} fresh={fresh} />
      <p><Link className="portal-link" href="/portal/articles/review">{C.back}</Link></p>
    </Shell>
  )
}
