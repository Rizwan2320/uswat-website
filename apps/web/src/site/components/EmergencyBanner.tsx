import { getEmergencyBanner } from '../lib/content'
import BannerExpiry from './BannerExpiry'
import { T } from './I18n'
import styles from './EmergencyBanner.module.css'

/* The emergency notice, above the utility bar of every page (plan 5.4). Set in Admin, Emergency banner; nothing is drawn
   while it is off. Not sticky (it scrolls away so it never eats a phone screen) and not dismissible. The kind is written as
   a word as well as shown as a colour. The text is what the editor typed; only the kind word and the region name are translated. */
export default async function EmergencyBanner() {
  const b = await getEmergencyBanner()
  if (!b) return null
  return (
    <BannerExpiry until={b.until}>
      <section className={`${styles.bar} ${styles[b.kind]}`} aria-label="Emergency notice">
        <div className={`container ${styles.inner}`}>
          <span className={styles.kind}>
            <T k={b.kindLabel} />
          </span>
          <p className={styles.text}>
            {b.heading ? <strong className={styles.heading}>{b.heading} </strong> : null}
            {b.message}
          </p>
          {b.link ? (
            <a className={styles.link} href={b.link.href} {...(b.link.href.startsWith('/') ? {} : { rel: 'noopener noreferrer' })}>
              {b.link.label}
            </a>
          ) : null}
        </div>
      </section>
    </BannerExpiry>
  )
}
