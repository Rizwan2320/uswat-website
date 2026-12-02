import { describe, expect, it } from 'vitest'
import {
  buildIcs,
  eventCountdown,
  googleCalendarUrl,
  icsEscape,
  icsFileName,
  icsFold,
  icsStamp,
  type CalendarEvent,
} from '../../src/site/events/calendar'

// 2026-12-07 10:00 in Pakistan = 05:00 UTC
const now = new Date('2026-12-07T05:00:00.000Z')
const at = (iso: string) => new Date(iso)

describe('eventCountdown', () => {
  const start = '2026-12-10T08:00:00.000Z' // 13:00 on the 10th in Pakistan
  it('counts Pakistan calendar days, tomorrow and today', () => {
    expect(eventCountdown(start, null, now)).toEqual({ phase: 'upcoming', text: 'Starts in 3 days' })
    expect(eventCountdown(start, null, at('2026-12-09T05:00:00Z')).text).toBe('Starts tomorrow')
    expect(eventCountdown(start, null, at('2026-12-10T03:00:00Z')).text).toBe('Starts today')
  })
  it('rolls to the next Pakistan day at 19:00 UTC, not midnight UTC', () => {
    // 18:59 UTC on the 8th is 23:59 on the 8th in Pakistan: two days left; one minute later it is the 9th: tomorrow
    expect(eventCountdown(start, null, at('2026-12-08T18:59:00Z')).text).toBe('Starts in 2 days')
    expect(eventCountdown(start, null, at('2026-12-08T19:00:00Z')).text).toBe('Starts tomorrow')
  })
  it('switches to minutes in the last hour and rounds up', () => {
    expect(eventCountdown(start, null, at('2026-12-10T07:00:00Z')).text).toBe('Starts in 60 minutes')
    expect(eventCountdown(start, null, at('2026-12-10T07:20:30Z')).text).toBe('Starts in 40 minutes')
    expect(eventCountdown(start, null, at('2026-12-10T07:59:30Z')).text).toBe('Starts in 1 minute')
  })
  it('is live from the start until the end, then ended', () => {
    const end = '2026-12-10T10:00:00.000Z'
    expect(eventCountdown(start, end, at('2026-12-10T08:00:00Z'))).toEqual({ phase: 'live', text: 'Happening now' })
    expect(eventCountdown(start, end, at('2026-12-10T09:59:59Z')).phase).toBe('live')
    expect(eventCountdown(start, end, at('2026-12-10T10:00:00Z'))).toEqual({ phase: 'ended', text: 'This event has ended' })
  })
  it('with no end time the event is over as soon as it starts', () => {
    expect(eventCountdown(start, null, at('2026-12-10T08:00:00Z')).phase).toBe('ended')
  })
  it('an unreadable start says nothing', () => {
    expect(eventCountdown('soon', null, now)).toEqual({ phase: 'ended', text: '' })
  })
})

describe('calendar file text', () => {
  it('stamps exact UTC instants', () => {
    expect(icsStamp('2026-12-10T08:00:00.000Z')).toBe('20261210T080000Z')
    expect(icsStamp('2026-12-10T13:00:00+05:00')).toBe('20261210T080000Z')
  })
  it('escapes backslash, semicolon, comma and line breaks, in that order', () => {
    expect(icsEscape('a\\b; c, d\ne\r\nf')).toBe('a\\\\b\; c\\, d\\ne\\nf')
  })
  it('folds at 75 octets, never inside a multi-byte character, and unfolding restores the line', () => {
    const long = 'SUMMARY:' + 'سیمینار برائے تحقیق '.repeat(12)
    const folded = icsFold(long)
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75)
    expect(folded.split('\r\n').slice(1).every((l) => l.startsWith(' '))).toBe(true)
    expect(folded.replace(/\r\n /g, '')).toBe(long)
    expect(icsFold('SHORT:line')).toBe('SHORT:line')
  })
  const ev: CalendarEvent = {
    uid: 'event-7@uswat.example',
    title: 'Seminar; research, ethics',
    startISO: '2026-12-10T08:00:00.000Z',
    endISO: '2026-12-10T10:30:00.000Z',
    venue: 'Main Hall, Odigram',
    description: 'Line one\nLine two',
    url: 'https://uswat.example/events/seminar',
  }
  it('writes a valid calendar with CRLF line ends and the standard parts', () => {
    const ics = buildIcs(ev, now)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.includes('\n') && !/[^\r]\n/.test(ics)).toBe(true) // every line break is CRLF
    const lines = ics.split('\r\n')
    expect(lines.slice(0, 3)).toEqual(['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//University of Swat//Website//EN'])
    expect(lines).toContain('UID:event-7@uswat.example')
    expect(lines).toContain('DTSTAMP:20261207T050000Z')
    expect(lines).toContain('DTSTART:20261210T080000Z')
    expect(lines).toContain('DTEND:20261210T103000Z')
    expect(lines).toContain('SUMMARY:Seminar\; research\\, ethics')
    expect(lines).toContain('LOCATION:Main Hall\\, Odigram')
    expect(lines).toContain('DESCRIPTION:Line one\\nLine two')
    expect(lines).toContain('URL:https://uswat.example/events/seminar')
  })
  it('leaves out what is not there and an end that is not after the start', () => {
    const ics = buildIcs({ ...ev, endISO: null, venue: ' ', description: null }, now)
    expect(ics).not.toMatch(/DTEND|LOCATION|DESCRIPTION/)
    expect(buildIcs({ ...ev, endISO: ev.startISO }, now)).not.toMatch(/DTEND/)
    expect(buildIcs({ ...ev, endISO: 'later' }, now)).not.toMatch(/DTEND/)
  })
  it('cannot be broken by a title that contains a line break and a fake property', () => {
    const ics = buildIcs({ ...ev, title: 'Hello\r\nATTENDEE:mailto:x@y.test' }, now)
    expect(ics.split('\r\n').some((l) => l.startsWith('ATTENDEE'))).toBe(false)
  })
  it('names the download safely', () => {
    expect(icsFileName('seminar-2026')).toBe('seminar-2026.ics')
    expect(icsFileName('../../etc/passwd "x"')).toBe('etc-passwd-x.ics')
    expect(icsFileName('***')).toBe('event.ics')
  })
})

describe('googleCalendarUrl', () => {
  it('fills title, UTC dates, location and details', () => {
    const u = new URL(
      googleCalendarUrl({
        uid: 'x', title: 'Seminar & talk', startISO: '2026-12-10T08:00:00.000Z', endISO: '2026-12-10T10:30:00.000Z',
        venue: 'Main Hall', description: 'About ethics', url: 'https://uswat.example/events/s',
      }),
    )
    expect(u.origin + u.pathname).toBe('https://calendar.google.com/calendar/render')
    expect(u.searchParams.get('action')).toBe('TEMPLATE')
    expect(u.searchParams.get('text')).toBe('Seminar & talk')
    expect(u.searchParams.get('dates')).toBe('20261210T080000Z/20261210T103000Z')
    expect(u.searchParams.get('location')).toBe('Main Hall')
    expect(u.searchParams.get('details')).toBe('About ethics\n\nhttps://uswat.example/events/s')
  })
  it('with no end the dates are a moment, and an empty venue is left out', () => {
    const u = new URL(googleCalendarUrl({ uid: 'x', title: 'T', startISO: '2026-12-10T08:00:00.000Z', url: 'https://u.test/e' }))
    expect(u.searchParams.get('dates')).toBe('20261210T080000Z/20261210T080000Z')
    expect(u.searchParams.has('location')).toBe(false)
  })
})
