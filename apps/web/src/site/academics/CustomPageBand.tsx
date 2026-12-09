import Link from 'next/link'

import { Bi, BiParas } from '../components/Bilingual'
import type { CustomBand } from '../home/homeLayout'
import { T } from '../components/I18n'

import styles from './Academics.module.css'
import { customId } from './pageLayout'

const internal = (href: string) => href.startsWith('/') && !href.startsWith('//')

function A({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return internal(href) ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className} rel="noopener noreferrer">
      {children}
    </a>
  )
}

/** A section the head or coordinator added in the CMS: text, a picture or cards. The words and links were checked by `toBands`. */
export default function CustomPageBand({ band, tint }: { band: CustomBand; tint: boolean }) {
  const id = customId(band)
  const green = band.kind === 'text' && band.tone === 'green'
  const heading = band.kind === 'picture' ? band.heading : band.heading
  const cls = `${styles.band} ${green ? styles.toneGreen : tint ? styles.tint : ''}`
  return (
    <section id={id} aria-labelledby={heading ? `${id}-h` : undefined} aria-label={heading ? undefined : band.kind === 'picture' ? band.alt : undefined} className={cls}>
      <div className="container">
        {heading ? (
          <h2 id={`${id}-h`} className={styles.h2}>
            <Bi en={heading} ur={band.headingUr} />
          </h2>
        ) : null}
        {band.kind === 'text' ? (
          <>
            <div className={styles.prose}>
              <BiParas en={band.body} ur={band.bodyUr} />
            </div>
            {band.button ? (
              <A href={band.button.href} className={`${styles.btn} ${styles.ownLink}`}>
                <Bi en={band.button.label} ur={band.button.labelUr} />
              </A>
            ) : null}
          </>
        ) : null}
        {band.kind === 'picture' ? (
          <figure className={styles.ownFigure}>
            {/* eslint-disable-next-line @next/next/no-img-element -- a staff-uploaded picture already served from the media store at a safe address */}
            <img src={band.src} alt={band.alt} loading="lazy" decoding="async" />
            {band.caption ? (
              <figcaption>
                <Bi en={band.caption} ur={band.captionUr} />
              </figcaption>
            ) : null}
          </figure>
        ) : null}
        {band.kind === 'cards' ? (
          <ul className={styles.cards}>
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
        ) : null}
      </div>
    </section>
  )
}
