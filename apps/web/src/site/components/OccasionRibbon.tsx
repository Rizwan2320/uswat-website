import { getSpecialTreatment } from '../lib/content'
import BannerExpiry from './BannerExpiry'
import { T } from './I18n'
import styles from './OccasionRibbon.module.css'

/* The thin ribbon under the top bar on a special day (governance/specialDays.ts, set in Admin, Special days). Nothing is
   drawn when no day is active. It is not the emergency banner: it is calm, one line, and goes away by itself after the
   day (BannerExpiry hides it at its end time without a reload). The text is what the editor typed. */
export default async function OccasionRibbon() {
  const { ribbon } = await getSpecialTreatment()
  if (!ribbon) return null
  const cta = ribbon.day.cta
  return (
    <BannerExpiry until={new Date(ribbon.until).toISOString()}>
      <section className={`${styles.ribbon} ${styles[ribbon.level]}`} aria-label="Special day">
        <div className={`container ${styles.inner}`}>
          <p className={styles.text}>{ribbon.text}</p>
          {cta ? (
            <a className={styles.link} href={cta.href} {...(cta.href.startsWith('/') ? {} : { rel: 'noopener noreferrer' })}>
              {cta.label === 'Read more' ? <T k="Read more" /> : cta.label}
            </a>
          ) : null}
        </div>
      </section>
    </BannerExpiry>
  )
}
