import { T } from '../components/I18n'
import PageHeader from '../components/kit/PageHeader'
import Pagination from '../components/kit/Pagination'
import { formatDate } from '../articles/format'
import { ARTICLE_TOPIC_LABELS } from '@/collections/articleTopics'
import { departmentHref } from '../organisation/shape'
import { personHref } from '../people/browse'

import styles from './FacultyArticles.module.css'
import { DEFAULT_WORDING } from './wording'
import { ARTICLES_PATH, articleHref, facultyHref, type FacultyParams } from './params'
import type { FacultyListing as Listing, FilterChoices } from './queries'

/* T6 list of faculty articles: newest first, a GET form for the two filters (works without JavaScript), numbered pages. */

export default function FacultyListing({ params, listing, choices, wording }: { params: FacultyParams; listing: Listing; choices: FilterChoices; wording?: { pageTitle: string; pageIntro: string } }) {
  const filtered = Boolean(params.department || params.topic || params.author)
  const deptName = params.department ? choices.departments.find((d) => d.slug === params.department)?.name : undefined
  return (
    <>
      <PageHeader title={wording?.pageTitle ?? DEFAULT_WORDING.pageTitle} lede={wording?.pageIntro ?? DEFAULT_WORDING.pageIntro} crumbs={[{ label: 'Home', href: '/' }, { label: wording?.pageTitle ?? DEFAULT_WORDING.pageTitle }]} />
      <div className="container">
        <div className={styles.wrap}>
          {choices.departments.length > 0 || choices.topics.length > 0 || filtered ? (
            <form className={styles.bar} method="get" action={ARTICLES_PATH}>
              <div className={styles.filter}>
                {params.author ? <input type="hidden" name="author" value={params.author} /> : null}
                <div className={styles.field}>
                  <label htmlFor="department"><T k="Department" /></label>
                  <select id="department" name="department" className={styles.select} defaultValue={params.department ?? ''}>
                    <option value="">All departments</option>
                    {choices.departments.map((d) => (
                      <option key={d.slug} value={d.slug}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className={styles.field}>
                  <label htmlFor="topic"><T k="Topic" /></label>
                  <select id="topic" name="topic" className={styles.select} defaultValue={params.topic ?? ''}>
                    <option value="">All topics</option>
                    {choices.topics.map((t) => (
                      <option key={t.value} value={t.value}>{ARTICLE_TOPIC_LABELS[t.value]}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className={styles.go}><T k="Show" /></button>
              </div>
              {filtered ? (
                <a className={styles.clear} href={ARTICLES_PATH}><T k="Show all articles" /></a>
              ) : null}
            </form>
          ) : null}

          {listing.items.length ? (
            <>
              <p className={styles.count} role="status">
                {listing.totalDocs} {listing.totalDocs === 1 ? <T k="article" /> : <T k="articles" />}
                {deptName ? <> · {deptName}</> : null}
              </p>
              <ul className={styles.list}>
                {listing.items.map((a) => {
                  const ur = a.language === 'ur'
                  return (
                    <li key={a.id} className={styles.card}>
                      {a.picture ? <img className={styles.cardPicture} src={a.picture.src} alt="" loading="lazy" decoding="async" /> : null}
                      <h2 className={`${styles.cardTitle} ${ur ? styles.ur : ''}`} {...(ur ? { lang: 'ur', dir: 'rtl' } : {})}>
                        <a className={styles.cardLink} href={articleHref(a.slug)}>{a.title}</a>
                      </h2>
                      <ul className={styles.meta}>
                        {formatDate(a.approvedAt) ? <li>{formatDate(a.approvedAt)}</li> : null}
                        <li>{a.readingMinutes} <T k="min read" /></li>
                        {a.topicLabel ? <li>{a.topicLabel}</li> : null}
                        {ur ? <li lang="ur">اردو</li> : null}
                      </ul>
                      {a.authorName ? (
                        <p className={styles.byline}>
                          <T k="By" /> {a.authorSlug ? <a href={personHref(a.authorSlug)}>{a.authorName}</a> : a.authorName}
                          {a.departmentName ? (
                            <>
                              {' · '}
                              {a.departmentSlug ? <a href={departmentHref(a.departmentSlug)}>{a.departmentName}</a> : a.departmentName}
                            </>
                          ) : null}
                        </p>
                      ) : null}
                      <p className={`${styles.summary} ${ur ? styles.ur : ''}`} {...(ur ? { lang: 'ur', dir: 'rtl' } : {})}>{a.summary}</p>
                      {a.sample ? <span className={styles.pill}><T k="Sample" /></span> : null}
                    </li>
                  )
                })}
              </ul>
            </>
          ) : (
            <p className={styles.empty}>
              <T k={filtered ? 'No articles match these choices.' : 'No articles yet'} />
            </p>
          )}

          <Pagination page={listing.page} pageCount={listing.totalPages} hrefFor={(n) => facultyHref({ ...params, page: n })} />
        </div>
      </div>
    </>
  )
}
