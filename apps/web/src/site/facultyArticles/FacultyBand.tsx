import { getFacultyWording } from '../lib/content'
import { T } from '../components/I18n'
import { ArrowRightIcon, CalendarIcon } from '../components/icons'
import { formatDate } from '../articles/format'
import { initialsOf, toneOf } from '../people/browse'

import styles from './FacultyBand.module.css'
import { ARTICLES_PATH, articleHref } from './params'
import BandTitle from './BandTitle'
import { latestArticles } from './queries'

const TONES = [styles.tone0, styles.tone1, styles.tone2] as const

/* "From our Faculty": the three newest approved articles under News & Events. It draws nothing while there are none, so the
   page never shows an empty heading or a made-up card. The whole card is one link (the title's stretched link); the byline is
   plain text so no link sits inside another. An article written in Urdu reads right to left inside its own card. */
export default async function FacultyBand() {
  const [items, wording] = await Promise.all([latestArticles(3), getFacultyWording()])
  if (items.length === 0) return null
  return (
    <section className={`${styles.section} on-light`} aria-labelledby="faculty-title">
      <div className="container">
        <h2 id="faculty-title" className="section-title"><BandTitle en={wording.bandTitle} ur={wording.bandTitleUr} /></h2>
        <ul className={`${styles.grid} pop-grid`}>
          {items.map((a) => {
            const ur = a.language === 'ur'
            const date = formatDate(a.approvedAt)
            return (
              <li key={a.id} className={`pop ${styles.card}`}>
                {/* The picture slot: the author's initials on a brand colour, with the article's own picture (or, without one, the author's photo) laid over them when there is one.
                    If the photo is slow or fails to load, the initials show instead of an empty box. Decorative (the author's name is
                    in the text below), so no alt text. */}
                <div className={`media ${styles.photo} ${TONES[toneOf(a.authorSlug ?? a.slug)]}`} aria-hidden="true">
                  <span className={styles.initials}>{initialsOf(a.authorName ?? '') || '·'}</span>
                  {a.picture || a.authorPhoto ? <img className={`${styles.img} ${a.picture ? styles.imgPicture : ''}`} src={(a.picture ?? a.authorPhoto)!.src} alt="" loading="lazy" decoding="async" /> : null}
                  <span className={styles.topic}><T k="Article" /></span>
                </div>
                <div className={styles.body}>
                <h3 className={`card-title ${styles.title} ${ur ? styles.ur : ''}`} {...(ur ? { lang: 'ur', dir: 'rtl' } : {})}>
                  <a className="stretched" href={articleHref(a.slug)}>{a.title}</a>
                </h3>
                <p className={`${styles.summary} ${ur ? styles.ur : ''}`} {...(ur ? { lang: 'ur', dir: 'rtl' } : {})}>{a.summary}</p>
                {a.authorName ? (
                  <p className={styles.byline}>
                    <span className={styles.by}><T k="By" /></span> {a.authorName}
                    {a.departmentName ? <span className={styles.dept}>{a.departmentName}</span> : null}
                  </p>
                ) : null}
                <p className={styles.meta}>
                  {date ? (
                    <>
                      <CalendarIcon /> <time dateTime={a.approvedAt}>{date}</time> ·{' '}
                    </>
                  ) : null}
                  {a.readingMinutes} <T k="min read" />
                  {a.sample ? <span className={styles.pill}><T k="Sample" /></span> : null}
                </p>
                <span className={styles.more}>
                  <T k="Read More" /> <ArrowRightIcon className="card-arrow flip" />
                </span>
                </div>
              </li>
            )
          })}
        </ul>
        <div className={styles.allRow}>
          <a className={styles.all} href={ARTICLES_PATH}>
            <T k="View all articles" /> <ArrowRightIcon className={`btn-arrow ${styles.allArrow}`} />
          </a>
        </div>
      </div>
    </section>
  )
}
