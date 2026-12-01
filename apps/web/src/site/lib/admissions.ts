import type { AdmissionsData } from '../home/homeMap'
import { formatDate } from './dates'

export type AdmissionsPhase = 'upcoming' | 'open' | 'closed'

export type AdmissionsState = {
  phase: AdmissionsPhase
  /** True only while applications are being taken. */
  open: boolean
  headline: string
  detail: string
  ctaLabel: string
  ctaHref: string
}

const DAY_MS = 86_400_000
/** Pakistan has no daylight saving, so a fixed +5 h shift gives the Pakistan calendar day. */
const PKT_OFFSET_MS = 5 * 3_600_000

/** The Pakistan calendar day ("2026-12-01") of an instant. */
export function pktDay(at: Date): string {
  return new Date(at.getTime() + PKT_OFFSET_MS).toISOString().slice(0, 10)
}

/** Whole calendar days from one "YYYY-MM-DD" to another (negative when the second is earlier). */
export function daysBetween(fromDay: string, toDay: string): number {
  return Math.round((Date.parse(`${toDay}T00:00:00Z`) - Date.parse(`${fromDay}T00:00:00Z`)) / DAY_MS)
}

const inDays = (n: number) => (n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`)

export function getAdmissionsPhase(admissions: AdmissionsData, now: Date): AdmissionsPhase {
  if (admissions.opensISO && now.getTime() < new Date(admissions.opensISO).getTime()) return 'upcoming'
  return now.getTime() <= new Date(admissions.deadlineISO).getTime() ? 'open' : 'closed'
}

/* Pure: the server renders it once (the page revalidates every five minutes) and the browser re-runs it every minute,
   so the phase and the day count stay right on a cached page. All day counts are Pakistan calendar days. */
export function getAdmissionsState(admissions: AdmissionsData, now: Date = new Date()): AdmissionsState {
  const phase = getAdmissionsPhase(admissions, now)
  const today = pktDay(now)
  if (phase === 'upcoming' && admissions.opensISO) {
    const left = daysBetween(today, admissions.opensISO.slice(0, 10))
    return {
      phase,
      open: false,
      headline: `Admissions ${admissions.session} Open Soon`,
      detail: `Opens ${formatDate(admissions.opensISO)} | ${inDays(left)}`,
      ctaLabel: 'View Admissions',
      ctaHref: admissions.closedUrl,
    }
  }
  if (phase === 'open') {
    const left = daysBetween(today, admissions.deadlineISO.slice(0, 10))
    const closes = left <= 0 ? 'Last day today' : left === 1 ? 'Closes tomorrow' : `Closes in ${left} days`
    return {
      phase,
      open: true,
      headline: `Admissions Open – ${admissions.session}`,
      // A single separator (the mockup had "| |").
      detail: `${closes} | Last Date: ${formatDate(admissions.deadlineISO)}`,
      ctaLabel: 'Apply Online',
      ctaHref: admissions.applyUrl,
    }
  }
  return {
    phase,
    open: false,
    headline: `Admissions ${admissions.session} Closed`,
    detail: admissions.closedDetail,
    ctaLabel: 'View Admissions',
    ctaHref: admissions.closedUrl,
  }
}
