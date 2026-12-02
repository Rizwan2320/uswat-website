'use client'

import { useEffect, useState, type ReactNode } from 'react'

import { useI18n } from '../components/I18n'
import { eventCountdown } from './calendar'
import styles from './EventActions.module.css'

/* The first render uses the server's clock (so it equals the server HTML, which is always English); the browser then takes
   over and re-checks every 30 seconds, so a cached page never shows an old count for long. Numbers are put into the
   translated sentence pattern ("Starts in {n} days"), so the Urdu word order is the translator's, not ours. */
export default function EventCountdown({
  startISO,
  endISO,
  serverNowISO,
  children,
}: {
  startISO: string
  endISO: string | null
  serverNowISO: string
  /** Shown until the event has ended (the Add to calendar buttons), so they go too without a reload. */
  children?: ReactNode
}) {
  const { t } = useI18n()
  const [now, setNow] = useState(() => new Date(serverNowISO))
  useEffect(() => {
    const tick = () => setNow(new Date())
    const first = setTimeout(tick, 0)
    const every = setInterval(tick, 30_000)
    return () => {
      clearTimeout(first)
      clearInterval(every)
    }
  }, [])
  const c = eventCountdown(startISO, endISO, now)
  if (!c.text) return null
  return (
    <>
      <p className={`${styles.count} ${styles[c.phase]}`} data-phase={c.phase} role="status">
        {phrase(c.text, t)}
      </p>
      {c.phase === 'ended' ? null : children}
    </>
  )
}

/** "Starts in 12 days" -> the translated pattern "Starts in {n} days" with the number put back; other lines are plain keys. */
function phrase(text: string, t: (k: string) => string): string {
  const m = /^Starts in (\d+) (days|minutes)$/.exec(text)
  if (m) return t(`Starts in {n} ${m[2]}`).replace('{n}', m[1]!)
  return t(text)
}
