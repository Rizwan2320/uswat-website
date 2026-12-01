import {
  CAMPUS_STATUS_LABELS,
  CAMPUS_STATUS_SENTENCES,
  isShownStatus,
  type CampusStatusData,
  type ShownStatus,
} from '../../governance/campusStatus'
import { isSafeHref } from '../../utilities/safeHref'

/** The published `campus-status` global as the site reads it. */
export type CampusStatusDoc = CampusStatusData

/** What the strip draws. Absent means nothing is drawn. */
export type CampusStatusView = {
  status: ShownStatus
  /** The status as a word, so the strip never rests on colour alone. */
  label: string
  /** The editor's sentence, or the plain standard sentence for the status. */
  message: string
  /** True when the message is the standard sentence (it is translated; an editor's own text is not). */
  standard: boolean
  /** ISO time the strip starts to show; set only when it is still in the future. */
  from?: string
  /** ISO time after which the strip hides itself in the browser without a reload. */
  until?: string
  /** "Mon, Dec 8, 2:00 PM" in Pakistan time, fixed locale so the server and browser print the same text. */
  untilText?: string
  link?: { label: string; href: string }
}

const PKT = 'Asia/Karachi'
const untilFormat = (iso: string) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: PKT }).format(
    new Date(iso),
  )

/**
 * The strip, or null. Nothing is drawn while the status is "Open as usual", is unknown, or its "Until" time has passed
 * (`now` is a parameter so this is testable). A start in the future is returned as `from` so the browser reveals it when
 * the time comes. The link needs its text and a safe address; one of the two alone, or an unsafe address, is dropped.
 */
export function toCampusStatus(doc: CampusStatusDoc | null | undefined, now: Date): CampusStatusView | null {
  if (!doc || !isShownStatus(doc.situation)) return null
  const status = doc.situation
  let until: string | undefined
  if (typeof doc.endsAt === 'string' && doc.endsAt.trim() !== '') {
    const t = Date.parse(doc.endsAt)
    if (!Number.isNaN(t)) {
      if (t <= now.getTime()) return null
      until = new Date(t).toISOString()
    }
  }
  let from: string | undefined
  if (typeof doc.startsAt === 'string' && doc.startsAt.trim() !== '') {
    const s = Date.parse(doc.startsAt)
    if (!Number.isNaN(s) && s > now.getTime()) from = new Date(s).toISOString()
  }
  const typed = typeof doc.message === 'string' ? doc.message.trim() : ''
  const link =
    typeof doc.linkLabel === 'string' && doc.linkLabel.trim() !== '' && typeof doc.linkUrl === 'string' && isSafeHref(doc.linkUrl)
      ? { label: doc.linkLabel.trim(), href: doc.linkUrl.trim() }
      : undefined
  return {
    status,
    label: CAMPUS_STATUS_LABELS[status],
    message: typed || CAMPUS_STATUS_SENTENCES[status],
    standard: typed === '',
    ...(from ? { from } : {}),
    ...(until ? { until, untilText: untilFormat(until) } : {}),
    ...(link ? { link } : {}),
  }
}
