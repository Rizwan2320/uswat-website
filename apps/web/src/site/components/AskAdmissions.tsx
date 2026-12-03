import { getAdmissionsContact } from '../lib/content'
import { T } from './I18n'
import styles from './AskAdmissions.module.css'

/* "Ask admissions": a button at the bottom corner of every page that opens WhatsApp with the university's number and a
   first message ready to send. Set in Admin, Admissions contact; nothing is drawn until a confirmed number is published.
   A plain link (no script), opened in a new tab, so it works everywhere WhatsApp does. */
export default async function AskAdmissions() {
  const c = await getAdmissionsContact()
  if (!c) return null
  return (
    <a className={styles.button} href={c.href} target="_blank" rel="noopener noreferrer" aria-describedby={c.hours ? 'ask-admissions-hours' : undefined}>
      <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          fill="currentColor"
          d="M12.04 2a9.9 9.9 0 0 0-8.5 14.9L2 22l5.25-1.5A9.9 9.9 0 1 0 12.04 2Zm0 1.8a8.1 8.1 0 1 1-4.3 15l-.3-.2-3.1.9.9-3-.2-.3A8.1 8.1 0 0 1 12.04 3.8Zm-3 4.3c-.2 0-.5.1-.7.4-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.9 4.4 4 2.2.9 2.6.7 3.1.7s1.5-.6 1.7-1.2c.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.6-.4l-1.8-.9c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.6.1-.3-.1-1.1-.4-2.1-1.3-.8-.7-1.3-1.5-1.4-1.8-.2-.3 0-.4.1-.5l.4-.5.3-.4c.1-.2.1-.3 0-.5l-.8-2c-.2-.5-.4-.5-.6-.5Z"
        />
      </svg>
      <span className={styles.text}>
        <span className={styles.label}>
          <T k="Ask admissions" />
        </span>
        <span className="sr-only">
          {' '}
          <T k="(WhatsApp, opens in a new tab)" />
        </span>
        {c.hours ? (
          <span id="ask-admissions-hours" className={styles.hours} dir="auto">
            {c.hours}
          </span>
        ) : null}
      </span>
    </a>
  )
}
