import { T } from '../components/I18n'
import { formatDate } from '../articles/format'

import styles from './FacultyArticles.module.css'
import { ARTICLES_PATH, articleHref } from './params'
import { recentArticles } from './queries'

/* The newest three published articles by one person or in one department, on that person's or department's page, with a
   link to the filtered list that carries the total. Nothing is drawn when there are none. A database that cannot be
   reached draws nothing too: the page around it must still answer. */

export type StripKind = 'author' | 'department'

export default async function ArticlesStrip({ kind, slug }: { kind: StripKind; slug: string }) {
  let found: Awaited<ReturnType<typeof recentArticles>>
  try {
    found = await recentArticles(kind, slug)
  } catch {
    return null
  }
  if (!found.items.length) return null
  const id = `articles-${kind}`
  const more = `${ARTICLES_PATH}?${kind}=${encodeURIComponent(slug)}`
  return (
    <section aria-labelledby={id} className={styles.strip}>
      <h2 id={id} className={styles.heading}>
        <T k={kind === 'author' ? 'Articles by this person' : 'Articles'} />
      </h2>
      <ul className={styles.list}>
        {found.items.map((a) => {
          const ur = a.language === 'ur'
          return (
            <li key={a.id} className={styles.card}>
              <h3 className={`${styles.cardTitle} ${ur ? styles.ur : ''}`} {...(ur ? { lang: 'ur', dir: 'rtl' } : {})}>
                <a className={styles.cardLink} href={articleHref(a.slug)}>{a.title}</a>
              </h3>
              <ul className={styles.meta}>
                {formatDate(a.approvedAt) ? <li>{formatDate(a.approvedAt)}</li> : null}
                <li>{a.readingMinutes} <T k="min read" /></li>
                {a.topicLabel ? <li>{a.topicLabel}</li> : null}
              </ul>
              {kind === 'department' && a.authorName ? <p className={styles.byline}><T k="By" /> {a.authorName}</p> : null}
              <p className={`${styles.summary} ${ur ? styles.ur : ''}`} {...(ur ? { lang: 'ur', dir: 'rtl' } : {})}>{a.summary}</p>
            </li>
          )
        })}
      </ul>
      <a className={styles.back} href={more}>
        <T k="Show all articles" /> ({found.total})
      </a>
    </section>
  )
}
