import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'

import ArticleDiff from '@/modules/portal/articles/ArticleDiff'
import ArticleReview from '@/modules/portal/articles/ArticleReview'
import { diffBlocks, diffFields, hasChanges } from '@/modules/portal/articles/diff'
import { countWords, parseMarkup, readingMinutes } from '@/modules/portal/articles/markup'
import { deciderService } from '@/modules/portal/articles/wiring'
import { COPY } from '@/modules/portal/copy'
import { requirePortalPage } from '@/modules/portal/server'
import Shell from '@/modules/portal/Shell'

export const dynamic = 'force-dynamic'
export const metadata = { title: COPY.articleReview.title }

const C = COPY.articleReview

export default async function ArticleReviewDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ against?: string }> }) {
  const { id } = await params
  const { against } = await searchParams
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
  const base = d.baselines.find((b) => b.kind === against) ?? d.baselines[0] ?? null
  const when = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
  const CH = C.changes
  const blockChanges = base ? diffBlocks(parseMarkup(base.body), blocks) : []
  const fieldChanges = base ? diffFields(base, d) : []
  const other = base ? d.baselines.find((b) => b.kind !== base.kind) : undefined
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
      <section aria-labelledby="changes-title" data-testid="changes">
        <h2 id="changes-title">{CH.title}</h2>
        {base ? (
          <>
            <p data-testid="changes-against" data-kind={base.kind}>{CH.against[base.kind](when.format(new Date(base.at)) + ' UTC')}</p>
            {other ? <p><Link className="portal-link" href={`/portal/articles/review/${d.id}?against=${other.kind}`} data-testid="changes-switch">{CH.switchTo[other.kind]}</Link></p> : null}
            {hasChanges(blockChanges) || fieldChanges.length > 0 ? (
              <>
                <p className="hint">{CH.intro}</p>
                <ArticleDiff fields={fieldChanges} blocks={blockChanges} topicLabel={(t) => COPY.articles.topics[t as keyof typeof COPY.articles.topics] ?? t} rtl={ur} />
              </>
            ) : (
              <p data-testid="changes-none">{CH.none}</p>
            )}
          </>
        ) : (
          <p data-testid="changes-first">{CH.noBaseline}</p>
        )}
      </section>
      <ArticleReview articleId={d.id} rev={d.rev} fresh={fresh} blocks={blocks} rtl={ur} />
      <p><Link className="portal-link" href="/portal/articles/review">{C.back}</Link></p>
    </Shell>
  )
}
