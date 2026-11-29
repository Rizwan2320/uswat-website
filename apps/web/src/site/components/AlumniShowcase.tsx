import { alumniWorkPath } from '../content/alumni'
import { getAlumni } from '../lib/content'
import { T } from './I18n'
import { ArrowRightIcon } from './icons'
import SafeImage from './SafeImage'
import styles from './AlumniShowcase.module.css'

/* "Our Alumni": up to six cards, each a photograph of a graduate and the headline of their thesis or research. A card is
   one link to the work when it has an address (the work's own page here, or the full text elsewhere), and a plain card
   when the editor gave none. The cards come from the admin (Home page content, Our Alumni); with none entered the sample
   cards in content/alumni.ts stay, flagged `sample`, and the section says so. The link to the sample research list is
   shown only with the samples. */
export default async function AlumniShowcase() {
  const { heading, intro, fromCms, cards } = await getAlumni()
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
            const external = c.href != null && !c.href.startsWith('/')
            return (
              <li key={c.key} className={styles.cell}>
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
                      {c.href ? (
                        <a className="stretched" href={c.href} {...(external ? { rel: 'noopener noreferrer', target: '_blank' } : {})}>{c.title}</a>
                      ) : (
                        c.title
                      )}
                    </h3>
                    {c.meta ? <p className={styles.meta}>{c.meta}</p> : null}
                    {c.summary ? <p className={styles.summary}>{c.summary}</p> : <span className={styles.summary} />}
                    {c.href ? (
                      <span className={`card-arrow ${styles.more}`}>
                        <T k="Read the work" /> <ArrowRightIcon className="flip" />
                      </span>
                    ) : null}
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
        {fromCms ? null : (
          <p className={styles.all}>
            <a href={alumniWorkPath}><T k="View all alumni research" /> <ArrowRightIcon className="flip" /></a>
          </p>
        )}
      </div>
    </section>
  )
}
