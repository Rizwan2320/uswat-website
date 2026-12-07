import { ARTICLE_TOPIC_LABELS } from '@/collections/articleTopics'

import { formatDate } from '../articles/format'
import { T } from '../components/I18n'
import PageHeader from '../components/kit/PageHeader'
import { departmentHref } from '../organisation/shape'
import { personHref } from '../people/browse'

import ArticleBlocks from './ArticleBlocks'
import styles from './FacultyArticles.module.css'
import { ARTICLES_PATH, facultyHref } from './params'
import type { ArticleView } from './shape'

/* T5 article: the checked blocks only. An article written in Urdu reads right to left in the Urdu typeface; the page around it keeps the site's language. */

export default function FacultyArticlePage({ article: a }: { article: ArticleView }) {
  const ur = a.language === 'ur'
  const dir = ur ? ({ lang: 'ur', dir: 'rtl' } as const) : ({ lang: 'en', dir: 'ltr' } as const)
  const date = formatDate(a.approvedAt)
  return (
    <>
      <PageHeader title={a.title} lede={a.summary} crumbs={[{ label: 'Home', href: '/' }, { label: 'Articles', href: ARTICLES_PATH }, { label: a.title }]} />
      <article className="container">
        <div className={styles.article}>
          {a.sample ? (
            <p className={styles.sampleNote} role="note">
              <T k="This page shows sample data for layout testing. It is not information about the university." />
            </p>
          ) : null}
          {a.picture ? (
            <figure className={styles.figure}>
              <img src={a.picture.src} alt={a.picture.alt} decoding="async" />
            </figure>
          ) : null}
          <ul className={styles.facts}>
            {date ? <li>{date}</li> : null}
            <li>
              {a.readingMinutes} <T k="min read" />
            </li>
            {a.topicLabel ? <li>{a.topicLabel}</li> : null}
          </ul>
          {a.authorName ? (
            <p className={styles.author}>
              <T k="By" /> {a.authorSlug ? <a href={personHref(a.authorSlug)}>{a.authorName}</a> : a.authorName}
              {a.departmentName ? (
                <>
                  {' · '}
                  {a.departmentSlug ? <a href={departmentHref(a.departmentSlug)}>{a.departmentName}</a> : a.departmentName}
                </>
              ) : null}
            </p>
          ) : null}
          <div {...dir} className={ur ? styles.ur : undefined}>
            <ArticleBlocks blocks={a.blocks} className={styles.prose} />
          </div>
          {a.keywords.length ? (
            <ul className={styles.topics} aria-label="Keywords">
              {a.keywords.map((k) => (
                <li key={k} className={styles.topic} {...(ur ? { lang: 'ur' } : {})}>
                  {k}
                </li>
              ))}
            </ul>
          ) : null}
          <p>
            <a className={styles.back} href={facultyHref({ ...(a.departmentSlug ? { department: a.departmentSlug } : {}) })}>
              <T k="More articles" />
              {a.departmentName ? <> · {a.departmentName}</> : null}
            </a>
          </p>
        </div>
      </article>
    </>
  )
}
