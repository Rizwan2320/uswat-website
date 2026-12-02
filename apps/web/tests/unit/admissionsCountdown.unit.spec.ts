import { describe, expect, it } from 'vitest'
import { admissions as file } from '../../src/site/content/admissions'
import { toAdmissions } from '../../src/site/home/homeMap'
import { daysBetween, getAdmissionsPhase, getAdmissionsState, pktDay } from '../../src/site/lib/admissions'
import { opensBeforeDeadline } from '../../src/governance/homeContent'

const build = (opens: string | null, deadline: string | null) =>
  toAdmissions({ admissions: { session: 'Spring 2027', opens, deadline } }, file)
const at = (iso: string) => new Date(iso)

describe('Pakistan day helpers', () => {
  it('moves to the next Pakistan day at 19:00 UTC', () => {
    expect(pktDay(at('2026-12-01T18:59:00Z'))).toBe('2026-12-01')
    expect(pktDay(at('2026-12-01T19:00:00Z'))).toBe('2026-12-02')
  })
  it('counts calendar days across a month and a leap day', () => {
    expect(daysBetween('2026-12-01', '2026-12-13')).toBe(12)
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2)
    expect(daysBetween('2026-12-05', '2026-12-01')).toBe(-4)
  })
})

describe('admissions phases and the day count', () => {
  const a = build('2027-03-01', '2027-04-15')

  it('is upcoming before the opening day, with the days left', () => {
    const s = getAdmissionsState(a, at('2027-02-17T06:00:00Z'))
    expect(s.phase).toBe('upcoming')
    expect(s.open).toBe(false)
    expect(s.headline).toBe('Admissions Spring 2027 Open Soon')
    expect(s.detail).toBe('Opens March 1, 2027 | In 12 days')
    expect(s.ctaLabel).toBe('View Admissions')
  })

  it('says tomorrow the day before, and is open from the first minute of the opening day (Pakistan)', () => {
    expect(getAdmissionsState(a, at('2027-02-28T06:00:00Z')).detail).toContain('| Tomorrow')
    // 2027-02-28T19:00:00Z is 00:00 on 1 March in Pakistan
    expect(getAdmissionsPhase(a, at('2027-02-28T18:59:59Z'))).toBe('upcoming')
    expect(getAdmissionsPhase(a, at('2027-02-28T19:00:00Z'))).toBe('open')
  })

  it('is open with a count, then "Closes tomorrow", then "Last day today", then closed after midnight Pakistan time', () => {
    expect(getAdmissionsState(a, at('2027-04-03T06:00:00Z')).detail).toMatch(/^Closes in 12 days \| Last Date: April 15, 2027$/)
    expect(getAdmissionsState(a, at('2027-04-14T06:00:00Z')).detail).toMatch(/^Closes tomorrow/)
    const last = getAdmissionsState(a, at('2027-04-15T18:00:00Z')) // 23:00 on the last day in Pakistan
    expect(last.open).toBe(true)
    expect(last.detail).toMatch(/^Last day today/)
    expect(last.headline).toBe('Admissions Open – Spring 2027')
    expect(last.ctaLabel).toBe('Apply Online')
    const after = getAdmissionsState(a, at('2027-04-15T19:00:00Z')) // 00:00 next day
    expect(after.phase).toBe('closed')
    expect(after.headline).toBe('Admissions Spring 2027 Closed')
  })

  it('with no opening date behaves as before: open until the last day, then closed', () => {
    const b = build(null, '2027-04-15')
    expect(b.opensISO).toBeNull()
    expect(getAdmissionsPhase(b, at('2026-12-01T00:00:00Z'))).toBe('open')
    expect(getAdmissionsPhase(b, at('2027-04-16T00:00:00Z'))).toBe('closed')
  })

  it('an opening date with no last date shows opens-soon, then closed (never open)', () => {
    const c = build('2027-03-01', null)
    expect(getAdmissionsPhase(c, at('2027-02-01T00:00:00Z'))).toBe('upcoming')
    expect(getAdmissionsPhase(c, at('2027-03-02T00:00:00Z'))).toBe('closed')
  })

  it('the unchanged sourced fallback stays closed (its date has passed and is unverified)', () => {
    const f = toAdmissions(null, file)
    expect(f.opensISO).toBeNull()
    expect(getAdmissionsState(f, at('2026-12-01T00:00:00Z')).phase).toBe('closed')
  })
})

describe('opensBeforeDeadline', () => {
  const opts = (deadline: unknown) => ({ siblingData: { deadline }, req: { t: (k: string) => k } }) as never
  it('accepts empty values and an opening day on or before the last day', () => {
    expect(opensBeforeDeadline(undefined, opts('2027-04-15'))).toBe(true)
    expect(opensBeforeDeadline('2027-03-01T00:00:00.000Z' as never, opts(undefined))).toBe(true)
    expect(opensBeforeDeadline('2027-04-15T00:00:00.000Z' as never, opts('2027-04-15T00:00:00.000Z'))).toBe(true)
  })
  it('rejects an opening day after the last day', () => {
    expect(opensBeforeDeadline('2027-05-01T00:00:00.000Z' as never, opts('2027-04-15T00:00:00.000Z'))).toBe(
      'The first day cannot be after the last day to apply.',
    )
  })
})
