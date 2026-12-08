import Link from 'next/link'

import { Bi, BiParas } from '../components/Bilingual'
import { T } from '../components/I18n'

import styles from './CustomBands.module.css'
import type { HomeBand } from './homeLayout'

type Custom = Exclude<HomeBand, { kind: 'builtIn' }>

/** A link to this site (a path) or away from it. Addresses were checked when saved and again when read (utilities/safeHref). */
function A({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return href.startsWith('/') ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className}>
      {children}
    </a>
  )
}

/** One band added in the CMS: text, a picture, or a row of cards. */
export default function CustomBand({ band }: { band: Custom }) {
  const titleId = `home-band-${band.id}`
  if (band.kind === 'text') {
    return (
      <section className={`section ${styles.section} ${band.tone === 'green' ? styles.green : ''}`} aria-labelledby={titleId}>
        <div className={`container ${styles.narrow}`}>
          <h2 id={titleId} className="section-title">
            <Bi en={band.heading} ur={band.headingUr} />
          </h2>
          <BiParas en={band.body} ur={band.bodyUr} className={styles.body} />
          {band.button ? (
            <div className={styles.btnRow}>
              <A href={band.button.href} className={styles.btn}>
                <Bi en={band.button.label} ur={band.button.labelUr} />
              </A>
            </div>
          ) : null}
        </div>
      </section>
    )
  }
  if (band.kind === 'picture') {
    return (
      <section className={`section ${styles.section}`} aria-labelledby={band.heading ? titleId : undefined} aria-label={band.heading ? undefined : band.alt}>
        <div className="container">
          {band.heading ? (
            <h2 id={titleId} className="section-title">
              <Bi en={band.heading} ur={band.headingUr} />
            </h2>
          ) : null}
          <figure className={styles.figure}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a staff-uploaded picture already served from the media store at a safe address */}
            <img src={band.src}alt={band.alt} loading="lazy" decoding="async" />
            {band.caption ? (
              <figcaption className={styles.caption}>
                <Bi en={band.caption} ur={band.captionUr} />
              </figcaption>
            ) : null}
          </figure>
        </div>
      </section>
    )
  }
  return (
    <section className={`section ${styles.section}`} aria-labelledby={band.heading ? titleId : undefined} aria-label={band.heading ? undefined : band.cards[0]?.title}>
      <div className="container">
        {band.heading ? (
          <h2 id={titleId} className="section-title">
            <Bi en={band.heading} ur={band.headingUr} />
          </h2>
        ) : null}
        <ul className={styles.grid} style={{ ['--n' as string]: Math.min(band.cards.length, 4) }}>
          {band.cards.map((c, i) => (
            <li key={i} className={styles.card}>
              <h3 className={styles.cardTitle}>
                <Bi en={c.title} ur={c.titleUr} />
              </h3>
              <p className={styles.cardText}>
                <Bi en={c.text} ur={c.textUr} />
              </p>
              {c.href ? (
                <A href={c.href}>
                  <T k="Learn more" />
                </A>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
