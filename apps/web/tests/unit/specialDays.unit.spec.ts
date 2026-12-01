import { describe, expect, it } from 'vitest'

import {
  activeDays,
  activeWindow,
  daysInMonth,
  effectiveTheme,
  splashSecondsOf,
  nextWindow,
  NO_TREATMENT,
  specialDayPublishProblems,
  treatmentFor,
  type SpecialDayView,
} from '../../src/governance/specialDays'

const at = (iso: string) => new Date(iso)
// Pakistan midnight is 19:00 UTC the evening before.
const aug14 = { id: 'a', level: 'major', repeats: true, month: 8, day: 14, lengthDays: 1 } as const

describe('yearly days (Pakistan time)', () => {
  it('start at midnight in Pakistan and end the next midnight', () => {
    expect(activeWindow(aug14, at('2027-08-13T18:59:59Z'))).toBeNull()
    expect(activeWindow(aug14, at('2027-08-13T19:00:00Z'))).not.toBeNull()
    expect(activeWindow(aug14, at('2027-08-14T18:59:59Z'))).not.toBeNull()
    expect(activeWindow(aug14, at('2027-08-14T19:00:00Z'))).toBeNull()
  })
  it('repeat every year without anyone editing them', () => {
    expect(activeWindow(aug14, at('2031-08-14T06:00:00Z'))).not.toBeNull()
  })
  it('can run several days and cross New Year', () => {
    const d = { ...aug14, month: 12, day: 30, lengthDays: 4 }
    expect(activeWindow(d, at('2027-12-31T12:00:00Z'))).not.toBeNull()
    expect(activeWindow(d, at('2028-01-02T12:00:00Z'))).not.toBeNull()
    expect(activeWindow(d, at('2028-01-03T19:30:00Z'))).toBeNull()
  })
  it('skips 29 February in a year that has none', () => {
    const d = { ...aug14, month: 2, day: 29 }
    expect(activeWindow(d, at('2027-02-28T12:00:00Z'))).toBeNull()
    expect(activeWindow(d, at('2027-03-01T12:00:00Z'))).toBeNull()
    expect(activeWindow(d, at('2028-02-29T06:00:00Z'))).not.toBeNull()
  })
  it('are never active with a missing or impossible date', () => {
    expect(activeWindow({ ...aug14, month: null }, at('2027-08-14T06:00:00Z'))).toBeNull()
    expect(activeWindow({ ...aug14, month: 13 }, at('2027-08-14T06:00:00Z'))).toBeNull()
    expect(activeWindow({ ...aug14, month: 4, day: 31 }, at('2027-04-30T06:00:00Z'))).toBeNull()
  })
  it('report the next window', () => {
    const next = nextWindow(aug14, at('2027-08-15T06:00:00Z'))
    expect(next && new Date(next.start).toISOString()).toBe('2028-08-13T19:00:00.000Z')
  })
})

describe('one-off days', () => {
  const eid = { id: 'e', level: 'major', repeats: false, startsAt: '2027-03-09T19:00:00Z', endsAt: '2027-03-12T19:00:00Z' } as const
  it('are active between their start and end only', () => {
    expect(activeWindow(eid, at('2027-03-09T18:59:00Z'))).toBeNull()
    expect(activeWindow(eid, at('2027-03-10T10:00:00Z'))).not.toBeNull()
    expect(activeWindow(eid, at('2027-03-12T19:00:00Z'))).toBeNull()
  })
  it('do not come back next year', () => {
    expect(activeWindow(eid, at('2028-03-10T10:00:00Z'))).toBeNull()
  })
  it('ignore a missing, invalid or backwards range', () => {
    expect(activeWindow({ ...eid, endsAt: null }, at('2027-03-10T10:00:00Z'))).toBeNull()
    expect(activeWindow({ ...eid, startsAt: 'nonsense' }, at('2027-03-10T10:00:00Z'))).toBeNull()
    expect(activeWindow({ ...eid, endsAt: eid.startsAt }, at('2027-03-10T10:00:00Z'))).toBeNull()
  })
})

describe('daysInMonth', () => {
  it('knows leap years', () => {
    expect(daysInMonth(2, 2028)).toBe(29)
    expect(daysInMonth(2, 2027)).toBe(28)
    expect(daysInMonth(4, 2027)).toBe(30)
  })
})

const D = (over: Partial<SpecialDayView>): SpecialDayView => ({
  id: 'x', level: 'major', repeats: true, month: 8, day: 14, lengthDays: 1,
  headline: 'Happy Independence Day', message: 'Greetings.', ribbonText: 'Happy Independence Day', ...over,
})
const NOON_AUG14 = at('2027-08-14T07:00:00Z')

describe('treatmentFor', () => {
  it('draws nothing when no day is active', () => {
    expect(treatmentFor([D({})], at('2027-08-20T07:00:00Z'))).toBe(NO_TREATMENT)
    expect(treatmentFor([], NOON_AUG14)).toBe(NO_TREATMENT)
  })
  it('gives a major day a slide, a ribbon, a popup and a footer line', () => {
    const t = treatmentFor([D({ popupEnabled: true, popupMessage: 'Joy', footerLine: 'Pakistan Zindabad' })], NOON_AUG14)
    expect(t.slides.map((s) => s.day.id)).toEqual(['x'])
    expect(t.ribbon?.text).toBe('Happy Independence Day')
    expect(t.popup?.day.id).toBe('x')
    expect(t.footer?.text).toBe('Pakistan Zindabad')
    expect(t.muted).toBeNull()
  })
  it('gives a standard day a slide and a ribbon only when ribbon text is filled in', () => {
    const quietRibbon = treatmentFor([D({ level: 'standard', ribbonText: '' })], NOON_AUG14)
    expect(quietRibbon.slides).toHaveLength(1)
    expect(quietRibbon.ribbon).toBeNull()
    expect(treatmentFor([D({ level: 'standard', ribbonText: 'Literacy Day' })], NOON_AUG14).ribbon?.text).toBe('Literacy Day')
  })
  it('never gives a standard day a popup or a footer line', () => {
    const t = treatmentFor([D({ level: 'standard', popupEnabled: true, popupMessage: 'x', footerLine: 'y' })], NOON_AUG14)
    expect(t.popup).toBeNull()
    expect(t.footer).toBeNull()
  })
  it('lets a quiet day win: calm ribbon, one slide, muted, no popup, no footer, nothing festive', () => {
    const t = treatmentFor(
      [
        D({ id: 'major', popupEnabled: true, popupMessage: 'Joy', footerLine: 'Party' }),
        D({ id: 'quiet', level: 'quiet', headline: 'In memory', ribbonText: 'We remember' }),
      ],
      NOON_AUG14,
    )
    expect(t.muted).not.toBeNull()
    expect(t.ribbon?.text).toBe('We remember')
    expect(t.slides.map((s) => s.day.id)).toEqual(['quiet'])
    expect(t.popup).toBeNull()
    expect(t.footer).toBeNull()
  })
  it('uses the headline as the ribbon of a quiet day with no ribbon text', () => {
    expect(treatmentFor([D({ level: 'quiet', headline: 'In memory', ribbonText: '' })], NOON_AUG14).ribbon?.text).toBe('In memory')
  })
  it('puts major days before standard ones and shows at most two slides', () => {
    const t = treatmentFor(
      [D({ id: 's1', level: 'standard' }), D({ id: 'm1' }), D({ id: 's2', level: 'standard' }), D({ id: 'm2' })],
      NOON_AUG14,
    )
    expect(t.slides).toHaveLength(2)
    expect(t.slides.map((s) => s.level)).toEqual(['major', 'major'])
  })
  it('carries the moment each part stops, for the browser', () => {
    const t = treatmentFor([D({ popupEnabled: true, popupMessage: 'Joy' })], NOON_AUG14)
    const end = Date.parse('2027-08-14T19:00:00Z')
    expect(t.ribbon?.until).toBe(end)
    expect(t.slides[0]?.until).toBe(end)
    expect(t.popup?.until).toBe(end)
  })
  it('skips a day with an unknown level', () => {
    expect(activeDays([D({ level: 'loud' })], NOON_AUG14)).toEqual([])
  })
})

describe('specialDayPublishProblems', () => {
  const ok = { ...D({}), repeats: true } as Parameters<typeof specialDayPublishProblems>[0]
  const codes = (d: object) => specialDayPublishProblems({ ...ok, ...d }, at('2027-06-01T00:00:00Z')).map((p) => p.code)
  it('accepts a complete day', () => expect(codes({})).toEqual([]))
  it('needs a level, headline and message', () => {
    expect(codes({ level: null })).toContain('SPECIAL_LEVEL_MISSING')
    expect(codes({ headline: ' ' })).toContain('SPECIAL_HEADLINE_MISSING')
    expect(codes({ message: '' })).toContain('SPECIAL_MESSAGE_MISSING')
  })
  it('needs a real yearly date and a sensible length', () => {
    expect(codes({ month: 2, day: 30 })).toContain('SPECIAL_DATE_INVALID')
    expect(codes({ month: 2, day: 29 })).toEqual([])
    expect(codes({ lengthDays: 30 })).toContain('SPECIAL_RANGE_INVALID')
  })
  it('needs a start and an end for a one-off day, in order, and not already past', () => {
    const one = { repeats: false, month: null, day: null }
    expect(codes({ ...one })).toContain('SPECIAL_DATE_INVALID')
    expect(codes({ ...one, startsAt: '2027-07-02T00:00:00Z', endsAt: '2027-07-01T00:00:00Z' })).toContain('SPECIAL_RANGE_INVALID')
    expect(codes({ ...one, startsAt: '2027-03-01T00:00:00Z', endsAt: '2027-03-03T00:00:00Z' })).toContain('SPECIAL_ENDED')
    expect(codes({ ...one, startsAt: '2027-07-01T00:00:00Z', endsAt: '2027-07-03T00:00:00Z' })).toEqual([])
  })
  it('keeps tentative for one-off days', () => {
    expect(codes({ tentative: true })).toContain('SPECIAL_TENTATIVE_YEARLY')
    expect(codes({ repeats: false, tentative: true, startsAt: '2027-07-01T00:00:00Z', endsAt: '2027-07-03T00:00:00Z' })).toEqual([])
  })
  it('needs ribbon text on major and quiet days only', () => {
    expect(codes({ ribbonText: '' })).toContain('SPECIAL_RIBBON_MISSING')
    expect(codes({ level: 'quiet', ribbonText: '' })).toContain('SPECIAL_RIBBON_MISSING')
    expect(codes({ level: 'standard', ribbonText: '' })).toEqual([])
  })
  it('allows a popup only on a major day, with a message', () => {
    expect(codes({ popupEnabled: true })).toContain('SPECIAL_POPUP_INCOMPLETE')
    expect(codes({ popupEnabled: true, popupMessage: 'Joy' })).toEqual([])
    expect(codes({ level: 'standard', popupEnabled: true, popupMessage: 'Joy' })).toContain('SPECIAL_POPUP_LEVEL')
  })
  it('needs both parts of a button or neither', () => {
    expect(codes({ linkLabel: 'Read', linkUrl: '' })).toContain('SPECIAL_BUTTON_INCOMPLETE')
    expect(codes({ linkLabel: 'Read', linkUrl: '/news' })).toEqual([])
  })
})

describe('festive look and the crest', () => {
  const now = at('2027-08-14T06:00:00Z')
  const day = (over: object): SpecialDayView => ({ ...aug14, headline: 'H', message: 'M', ribbonText: 'R', ...over })

  it('a quiet day is always calm and ignores any festive theme', () => {
    expect(effectiveTheme('quiet', 'crescent')).toBe('calm')
    expect(effectiveTheme('major', 'crescent')).toBe('crescent')
    expect(effectiveTheme('major', 'none')).toBeNull()
    expect(effectiveTheme('standard', 'anything-else')).toBeNull()
  })
  it('leaves the crest alone unless the day asks for a badge or a picture', () => {
    expect(treatmentFor([day({})], now).logo).toBeNull()
    const t = treatmentFor([day({ logoStyle: 'badge', theme: 'national' })], now)
    expect(t.logo).toMatchObject({ style: 'badge', theme: 'national', level: 'major' })
    expect(t.logo?.until).toBeGreaterThan(now.getTime())
  })
  it('a badge with no festive theme still shows a sparkle, and a quiet day gets the mourning ribbon', () => {
    expect(treatmentFor([day({ logoStyle: 'badge' })], now).logo?.theme).toBe('sparkle')
    expect(treatmentFor([day({ level: 'quiet', logoStyle: 'badge', theme: 'crescent' })], now).logo?.theme).toBe('calm')
  })
  it('a special logo needs its picture; without one nothing changes', () => {
    expect(treatmentFor([day({ logoStyle: 'custom' })], now).logo).toBeNull()
    expect(treatmentFor([day({ logoStyle: 'custom', logoImage: { src: '/x.png' } })], now).logo?.style).toBe('custom')
  })
  it('quiet wins: a major day active at the same time does not change the crest', () => {
    const t = treatmentFor([day({ id: 'm', logoStyle: 'badge' }), day({ id: 'q', level: 'quiet' })], now)
    expect(t.logo).toBeNull()
    const t2 = treatmentFor([day({ id: 'm', logoStyle: 'badge' }), day({ id: 'q', level: 'quiet', logoStyle: 'badge' })], now)
    expect(t2.logo?.theme).toBe('calm')
  })
  it('the first active day that changes the crest wins, major before standard', () => {
    const t = treatmentFor(
      [day({ id: 's', level: 'standard', logoStyle: 'badge', theme: 'learning' }), day({ id: 'm', logoStyle: 'badge', theme: 'crescent' })],
      now,
    )
    expect(t.logo).toMatchObject({ level: 'major', theme: 'crescent' })
  })
  it('refuses to publish a special logo with no picture', () => {
    const ok = { ...day({}), repeats: true } as Parameters<typeof specialDayPublishProblems>[0]
    const codes = (d: object) => specialDayPublishProblems({ ...ok, ...d }, at('2027-06-01T00:00:00Z')).map((p) => p.code)
    expect(codes({ logoStyle: 'custom' })).toContain('SPECIAL_LOGO_IMAGE_MISSING')
    expect(codes({ logoStyle: 'custom', logoImage: 5 })).toEqual([])
    expect(codes({ logoStyle: 'badge' })).toEqual([])
  })
})

describe('the full-screen greeting', () => {
  const now = at('2027-08-14T06:00:00Z')
  const day = (over: object): SpecialDayView => ({ ...aug14, headline: 'H', message: 'M', ribbonText: 'R', popupEnabled: true, ...over })
  const ok = { ...aug14, headline: 'H', message: 'M', ribbonText: 'R', popupEnabled: true } as Parameters<typeof specialDayPublishProblems>[0]
  const codes = (d: object) => specialDayPublishProblems({ ...ok, ...d }, at('2027-06-01T00:00:00Z')).map((p) => p.code)

  it('shows for a picture alone, a message alone, but not for neither', () => {
    expect(treatmentFor([day({ splashImage: { src: '/x.jpg' } })], now).popup).not.toBeNull()
    expect(treatmentFor([day({ popupMessage: 'Hello' })], now).popup).not.toBeNull()
    expect(treatmentFor([day({})], now).popup).toBeNull()
  })
  it('is off unless switched on, and never on a standard or quiet day', () => {
    expect(treatmentFor([day({ popupEnabled: false, splashImage: { src: '/x.jpg' } })], now).popup).toBeNull()
    expect(treatmentFor([day({ level: 'standard', splashImage: { src: '/x.jpg' } })], now).popup).toBeNull()
    expect(treatmentFor([day({ level: 'quiet', splashImage: { src: '/x.jpg' } })], now).popup).toBeNull()
  })
  it('cannot be published with neither a picture nor a message, or on a day that is not major', () => {
    expect(codes({})).toContain('SPECIAL_POPUP_INCOMPLETE')
    expect(codes({ splashImage: 7 })).toEqual([])
    expect(codes({ popupMessage: 'Hi' })).toEqual([])
    expect(codes({ level: 'standard', splashImage: 7 })).toContain('SPECIAL_POPUP_LEVEL')
  })
  it('stays between 3 and 10 seconds, five when not set', () => {
    expect(splashSecondsOf({})).toBe(5)
    expect(splashSecondsOf({ splashSeconds: null })).toBe(5)
    expect(splashSecondsOf({ splashSeconds: 1 })).toBe(3)
    expect(splashSecondsOf({ splashSeconds: 99 })).toBe(10)
    expect(splashSecondsOf({ splashSeconds: 7.4 })).toBe(7)
  })
})
