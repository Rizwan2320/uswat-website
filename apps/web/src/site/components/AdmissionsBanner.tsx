import { getAdmissions } from '../lib/content'
import AdmissionsBar from './AdmissionsBar'
import styles from './AdmissionsBanner.module.css'

/* Three-zone forest bar. The phase (opens soon, open, closed) and the day count come from the dates in the Home page content
   (or content/admissions.ts when empty). The server decides the first render; AdmissionsBar re-checks the clock in the browser,
   so the cached page (five minutes) never shows a stale count for long. */
export default async function AdmissionsBanner() {
  const admissions = await getAdmissions()
  return (
    <section className={styles.wrap} aria-labelledby="admissions-title">
      <div className="container">
        <AdmissionsBar admissions={admissions} serverNowISO={new Date().toISOString()} />
      </div>
    </section>
  )
}
