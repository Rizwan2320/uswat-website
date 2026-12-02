'use client'

import { useEffect, useState } from 'react'
import type { AdmissionsData } from '../home/homeMap'
import { getAdmissionsState } from '../lib/admissions'
import { ArrowRightIcon, GroupIcon, MegaphoneIcon } from './icons'
import styles from './AdmissionsBanner.module.css'

/* The first render uses the server's clock (so it equals the server HTML); after that the browser's own clock
   takes over and re-checks every minute. A page cached for five minutes therefore still shows the right day count,
   and flips to Closed (or to Open on the opening day) while the visitor is looking at it. */
export default function AdmissionsBar({
  admissions,
  serverNowISO,
}: {
  admissions: AdmissionsData
  serverNowISO: string
}) {
  const [now, setNow] = useState(() => new Date(serverNowISO))
  useEffect(() => {
    const tick = () => setNow(new Date())
    const first = setTimeout(tick, 0)
    const every = setInterval(tick, 60_000)
    return () => {
      clearTimeout(first)
      clearInterval(every)
    }
  }, [])
  const state = getAdmissionsState(admissions, now)
  return (
    <div className={styles.bar} data-phase={state.phase}>
      <div className={styles.zone}>
        <MegaphoneIcon className={styles.icon} />
        <div>
          <h2 id="admissions-title" className={styles.headline}>{state.headline}</h2>
          <p className={styles.detail} aria-live="off">{state.detail}</p>
        </div>
      </div>
      <div className={`${styles.zone} ${styles.mid}`}>
        <GroupIcon className={styles.icon} />
        <div>
          <p className={styles.headline2}>{admissions.servicesHeading}</p>
          <p className={styles.detail}>{admissions.levels.join(' · ')}</p>
        </div>
      </div>
      <a className={`btn btn--gold ${styles.cta}`} href={state.ctaHref} rel="noopener noreferrer">
        {state.ctaLabel} <ArrowRightIcon className="btn-arrow" />
      </a>
    </div>
  )
}
