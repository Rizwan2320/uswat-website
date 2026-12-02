import { daysBetween, pktDay } from '../lib/admissions'

/**
 * Event countdown words and "Add to calendar" output (docs/briefs/event-countdown.md). Pure, so it is unit-tested
 * without a browser or a database. Words and day counts are in Pakistan time; the calendar file and the Google link carry
 * exact UTC instants, so every calendar shows the right local time.
 */

export type CountdownState =
  | { phase: 'upcoming'; text: string }
  | { phase: 'live'; text: string }
  | { phase: 'ended'; text: string }

const MIN = 60_000

export function eventCountdown(startISO: string, endISO: string | null | undefined, now: Date): CountdownState {
  const start = Date.parse(startISO)
  const end = endISO ? Date.parse(endISO) : Number.NaN
  const at = now.getTime()
  if (Number.isNaN(start)) return { phase: 'ended', text: '' }
  if (at >= start) {
    // With no end time the event counts as a moment: over as soon as it starts.
    if (Number.isNaN(end)) return { phase: 'ended', text: 'This event has ended' }
    return at < end ? { phase: 'live', text: 'Happening now' } : { phase: 'ended', text: 'This event has ended' }
  }
  const mins = Math.ceil((start - at) / MIN)
  if (mins <= 60) return { phase: 'upcoming', text: mins <= 1 ? 'Starts in 1 minute' : `Starts in ${mins} minutes` }
  const days = daysBetween(pktDay(now), pktDay(new Date(start)))
  if (days <= 0) return { phase: 'upcoming', text: 'Starts today' }
  if (days === 1) return { phase: 'upcoming', text: 'Starts tomorrow' }
  return { phase: 'upcoming', text: `Starts in ${days} days` }
}

export type CalendarEvent = {
  /** Stable across downloads, so a calendar updates rather than duplicates: built from the page address. */
  uid: string
  title: string
  startISO: string
  endISO?: string | null
  venue?: string | null
  description?: string | null
  /** Absolute address of the event page. */
  url: string
}

/** 20261207T050000Z */
export function icsStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** RFC 5545 text escaping: backslash first, then semicolon, comma, and line breaks. */
export function icsEscape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n')
}

/** Fold a content line to 75 octets (not characters), continuation lines start with one space. Never splits a character. */
export function icsFold(line: string): string {
  const enc = new TextEncoder()
  if (enc.encode(line).length <= 75) return line
  const out: string[] = []
  let cur = ''
  let curBytes = 0
  let limit = 75
  for (const ch of line) {
    const b = enc.encode(ch).length
    if (curBytes + b > limit) {
      out.push(cur)
      cur = ''
      curBytes = 0
      limit = 74 // the leading space of the next line counts
    }
    cur += ch
    curBytes += b
  }
  out.push(cur)
  return out.join('\r\n ')
}

const valid = (iso: string | null | undefined): iso is string => !!iso && !Number.isNaN(Date.parse(iso))

/** The event as an .ics file (CRLF line ends, as the standard asks). Optional parts that are empty are left out. */
export function buildIcs(ev: CalendarEvent, now: Date): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//University of Swat//Website//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${ev.uid}`,
    `DTSTAMP:${icsStamp(now.toISOString())}`,
    `DTSTART:${icsStamp(ev.startISO)}`,
    ...(valid(ev.endISO) && Date.parse(ev.endISO) > Date.parse(ev.startISO) ? [`DTEND:${icsStamp(ev.endISO)}`] : []),
    `SUMMARY:${icsEscape(ev.title)}`,
    ...(ev.venue?.trim() ? [`LOCATION:${icsEscape(ev.venue.trim())}`] : []),
    ...(ev.description?.trim() ? [`DESCRIPTION:${icsEscape(ev.description.trim())}`] : []),
    `URL:${ev.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map(icsFold).join('\r\n') + '\r\n'
}

/** Google Calendar's "add event" link. With no end time the event is given the same end as its start (a moment). */
export function googleCalendarUrl(ev: CalendarEvent): string {
  const end = valid(ev.endISO) && Date.parse(ev.endISO) > Date.parse(ev.startISO) ? ev.endISO : ev.startISO
  const q = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.title,
    dates: `${icsStamp(ev.startISO)}/${icsStamp(end)}`,
  })
  if (ev.venue?.trim()) q.set('location', ev.venue.trim())
  const details = [ev.description?.trim(), ev.url].filter(Boolean).join('\n\n')
  q.set('details', details)
  return `https://calendar.google.com/calendar/render?${q.toString()}`
}

/** A filesystem-safe name for the download. */
export const icsFileName = (slug: string) => `${slug.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || 'event'}.ics`
