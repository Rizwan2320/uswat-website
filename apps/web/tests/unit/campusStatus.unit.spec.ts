import { describe, expect, it } from 'vitest'
import {
  CAMPUS_STATUS_LABELS,
  CAMPUS_STATUS_SENTENCES,
  CAMPUS_STATUSES,
  campusPublishProblems,
} from '../../src/governance/campusStatus'
import { toCampusStatus } from '../../src/site/home/campusStatusMap'

const now = new Date('2026-12-07T05:00:00.000Z') // 10:00 in Pakistan
const on = (over: Record<string, unknown> = {}) => ({ situation: 'closed', ...over })

describe('toCampusStatus', () => {
  it('draws nothing for Open as usual, an unknown status, or an empty document', () => {
    expect(toCampusStatus(null, now)).toBeNull()
    expect(toCampusStatus({}, now)).toBeNull()
    expect(toCampusStatus(on({ situation: 'open' }), now)).toBeNull()
    expect(toCampusStatus(on({ situation: 'party' }), now)).toBeNull()
    expect(toCampusStatus(on({ situation: null }), now)).toBeNull()
  })

  it('every shown status has a word and a standard sentence, and the default sentence is used when none is typed', () => {
    for (const s of CAMPUS_STATUSES.filter((x) => x !== 'open')) {
      const v = toCampusStatus(on({ situation: s }), now)
      expect(v?.label, s).toBe(CAMPUS_STATUS_LABELS[s])
      expect(v?.message, s).toBe(CAMPUS_STATUS_SENTENCES[s as Exclude<typeof s, 'open'>])
      expect(v?.standard, s).toBe(true)
    }
  })

  it('shows the editor’s sentence as typed, trimmed, and marks it as not standard', () => {
    const v = toCampusStatus(on({ message: '  Heavy snow on the Kanju road.  ' }), now)
    expect(v).toMatchObject({ message: 'Heavy snow on the Kanju road.', standard: false })
  })

  it('hides after the end time (at the exact moment too) and keeps the end time as ISO plus Pakistan-time text', () => {
    expect(toCampusStatus(on({ endsAt: '2026-12-07T04:59:59.000Z' }), now)).toBeNull()
    expect(toCampusStatus(on({ endsAt: '2026-12-07T05:00:00.000Z' }), now)).toBeNull()
    const v = toCampusStatus(on({ endsAt: '2026-12-08T09:00:00.000Z' }), now)
    expect(v?.until).toBe('2026-12-08T09:00:00.000Z')
    expect(v?.untilText).toBe('Tue, Dec 8, 2:00 PM')
    expect(toCampusStatus(on({ endsAt: 'not a date' }), now)?.until).toBeUndefined()
  })

  it('a start in the future is returned as `from`; a start in the past is ignored', () => {
    expect(toCampusStatus(on({ startsAt: '2026-12-08T03:00:00.000Z' }), now)?.from).toBe('2026-12-08T03:00:00.000Z')
    expect(toCampusStatus(on({ startsAt: '2026-12-06T03:00:00.000Z' }), now)?.from).toBeUndefined()
  })

  it('keeps a link only with text and a safe address', () => {
    expect(toCampusStatus(on({ linkLabel: ' Read ', linkUrl: ' /notices ' }), now)?.link).toEqual({ label: 'Read', href: '/notices' })
    expect(toCampusStatus(on({ linkLabel: 'Read' }), now)?.link).toBeUndefined()
    expect(toCampusStatus(on({ linkUrl: '/notices' }), now)?.link).toBeUndefined()
    expect(toCampusStatus(on({ linkLabel: 'Read', linkUrl: 'javascript:alert(1)' }), now)?.link).toBeUndefined()
  })
})

describe('campusPublishProblems', () => {
  const codes = (d: Record<string, unknown>) => campusPublishProblems(d, now).map((p) => p.code)
  it('Open as usual publishes with anything in it (that is how an old closure is taken down)', () => {
    expect(codes({ situation: 'open', endsAt: '2020-01-01T00:00:00Z', linkLabel: 'x' })).toEqual([])
    expect(codes({})).toEqual([])
  })
  it('a closure with no sentence and no times is fine', () => {
    expect(codes(on())).toEqual([])
  })
  it('refuses an end that has passed, is invalid, or is not after the start; and half a link', () => {
    expect(codes(on({ endsAt: '2026-12-07T04:00:00Z' }))).toEqual(['CAMPUS_END_PAST'])
    expect(codes(on({ endsAt: 'soon' }))).toEqual(['CAMPUS_END_INVALID'])
    expect(codes(on({ startsAt: 'later' }))).toEqual(['CAMPUS_START_INVALID'])
    expect(codes(on({ startsAt: '2026-12-09T00:00:00Z', endsAt: '2026-12-08T00:00:00Z' }))).toEqual(['CAMPUS_START_AFTER_END'])
    expect(codes(on({ linkLabel: 'Read' }))).toEqual(['CAMPUS_BUTTON_INCOMPLETE'])
    expect(codes(on({ linkUrl: '/x' }))).toEqual(['CAMPUS_BUTTON_INCOMPLETE'])
  })
  it('a good future window publishes', () => {
    expect(codes(on({ startsAt: '2026-12-08T00:00:00Z', endsAt: '2026-12-10T00:00:00Z', linkLabel: 'Read', linkUrl: '/notices' }))).toEqual([])
  })
})
