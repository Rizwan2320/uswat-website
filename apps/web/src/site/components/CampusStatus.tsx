import { getCampusStatus } from '../lib/content'
import { T } from './I18n'
import StatusWindow from './StatusWindow'
import styles from './CampusStatus.module.css'

/* The campus status strip, under the emergency banner on every page. Set in Admin, Campus status; nothing is drawn while the
   status is "Open as usual". Calm on purpose (a quiet tint, not a coloured alarm) and not dismissible. The status is always
   a word as well as a shape. The words and the standard sentences are translated; a sentence the editor typed is shown as typed. */
export default async function CampusStatus() {
  const s = await getCampusStatus()
  if (!s) return null
  const visible = !s.from
  return (
    <StatusWindow from={s.from} until={s.until} visible={visible}>
      <section className={`${styles.strip} ${styles[s.status]}`} aria-label="Campus status" data-status={s.status}>
        <div className={`container ${styles.inner}`}>
          <span className={styles.label}>
            <span className={styles.dot} aria-hidden="true" />
            <T k={s.label} />
          </span>
          <p className={styles.text}>
            {s.standard ? <T k={s.message} /> : s.message}
            {s.untilText ? (
              <>
                {' '}
                <span className={styles.until}>
                  <T k="Until" /> {s.untilText}
                </span>
              </>
            ) : null}
          </p>
          {s.link ? (
            <a className={styles.link} href={s.link.href} {...(s.link.href.startsWith('/') ? {} : { rel: 'noopener noreferrer' })}>
              {s.link.label}
            </a>
          ) : null}
        </div>
      </section>
    </StatusWindow>
  )
}
