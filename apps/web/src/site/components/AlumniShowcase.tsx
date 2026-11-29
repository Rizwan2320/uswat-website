import { alumniMeta, alumniPagePath, alumniWorkPath } from '../content/alumni'
import { getAlumni } from '../lib/content'
import { T } from './I18n'
import { ArrowRightIcon } from './icons'
import SafeImage from './SafeImage'
import styles from './AlumniShowcase.module.css'

/** How many works the landing page shows; the Alumni research page lists them all. Same number as ALUMNI_WORKS.onHome in the admin. */
export const HOME_ALUMNI_CARDS = 6

/* "Our Alumni": up to six cards, each a photograph of a graduate and the headline of their thesis or research. Every card
   is one link to the work's own page (/alumni/research/{slug}: abstract, keywords and the full-text button). The works come
   from the admin (Home page content, Our Alumni); with none entered the sample works in content/alumni.ts stay, flagged
   `sample`, and the section says so. */
export default async function AlumniShowcase() {
  const { heading, intro, works } = await getAlumni()
  const cards = works.slice(0, HOME_ALUMNI_CARDS)
  if (cards.length === 0) return null
  const anySample = cards.some((c) => c.sample)
  return (
    <section className={`${styles.section} on-light`} aria-labelledby="alumni-title">
      <div className="container">
        <h2 id="alumni-title" className="section-title">{heading || <T k="Our Alumni" />}</h2>
        <p className={styles.lede}>{intro || <T k="Graduates whose thesis and research carry the university's work into the world." />}</p>
        {anySample ? (
          <p className={styles.note}>
            <span className="sample-tag">Sample</span> <T k="Names, photographs and research shown here are placeholders to test the layout." />
          </p>
        ) : null}
        <ul className={`${styles.grid} pop-grid`}>
          {cards.map((c) => {
            const meta = alumniMeta(c)
            return (
              <li key={c.slug} className={styles.cell}>
                <article className={`pop ${styles.card}`}>
                  <div className={`media ${styles.photo}`}>
                    <SafeImage src={c.photo.src} alt={c.photo.alt} fill sizes="(max-width: 767px) 100vw, 360px" className={styles.img} />
                  </div>
                  <div className={styles.body}>
                    <p className={styles.who}>
                      <span className={styles.name}>{c.name}</span>
                      {c.sample ? <span className="sample-tag">Sample</span> : null}
                    </p>
                    <h3 className={`card-title ${styles.title}`}>
                      <a className="stretched" href={alumniPagePath(c.slug)}>{c.title}</a>
                    </h3>
                    {meta ? <p className={styles.meta}>{meta}</p> : null}
                    {c.summary ? <p className={styles.summary}>{c.summary}</p> : <span className={styles.summary} />}
                    <span className={`card-arrow ${styles.more}`}>
                      <T k="Read the work" /> <ArrowRightIcon className="flip" />
                    </span>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
        <p className={styles.all}>
          <a href={alumniWorkPath}><T k="View all alumni research" /> <ArrowRightIcon className="flip" /></a>
        </p>
      </div>
    </section>
  )
}
