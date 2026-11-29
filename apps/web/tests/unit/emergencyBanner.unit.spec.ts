import { describe, expect, it } from 'vitest'

import { bannerPublishProblems } from '../../src/governance/emergencyBanner'
import { toEmergencyBanner } from '../../src/site/home/emergencyMap'

const now = new Date('2026-11-29T10:00:00.000Z')
const on = (over: Record<string, unknown> = {}) => ({ active: true, kind: 'emergency', message: ' Closed tomorrow. ', ...over })

describe('toEmergencyBanner', () => {
  it('draws nothing when there is no document, it is off, or it has no message', () => {
    expect(toEmergencyBanner(null, now)).toBeNull()
    expect(toEmergencyBanner({}, now)).toBeNull()
    expect(toEmergencyBanner(on({ active: false }), now)).toBeNull()
    expect(toEmergencyBanner(on({ active: null }), now)).toBeNull()
    expect(toEmergencyBanner(on({ message: '   ' }), now)).toBeNull()
    expect(toEmergencyBanner(on({ message: null }), now)).toBeNull()
  })
  it('trims the text and names the kind in words', () => {
    expect(toEmergencyBanner(on({ heading: ' Campus closed ' }), now)).toEqual({
      kind: 'emergency',
      kindLabel: 'Emergency',
      heading: 'Campus closed',
      message: 'Closed tomorrow.',
    })
    expect(toEmergencyBanner(on({ kind: 'notice' }), now)?.kindLabel).toBe('Notice')
    expect(toEmergencyBanner(on({ kind: 'warning' }), now)?.kindLabel).toBe('Warning')
  })
  it('an unknown or missing kind falls back to Warning', () => {
    expect(toEmergencyBanner(on({ kind: 'party' }), now)?.kind).toBe('warning')
    expect(toEmergencyBanner(on({ kind: null }), now)?.kind).toBe('warning')
  })
  it('hides at and after the end time, and passes a future end time to the browser', () => {
    expect(toEmergencyBanner(on({ showUntil: '2026-11-29T09:59:59.000Z' }), now)).toBeNull()
    expect(toEmergencyBanner(on({ showUntil: '2026-11-29T10:00:00.000Z' }), now)).toBeNull()
    expect(toEmergencyBanner(on({ showUntil: '2026-11-29T10:00:01.000Z' }), now)?.until).toBe('2026-11-29T10:00:01.000Z')
    expect(toEmergencyBanner(on({ showUntil: 'not a date' }), now)?.until).toBeUndefined()
    expect(toEmergencyBanner(on({ showUntil: null }), now)?.until).toBeUndefined()
  })
  it('keeps the button only with both its text and a safe link', () => {
    expect(toEmergencyBanner(on({ linkLabel: ' Read ', linkUrl: ' /notices ' }), now)?.link).toEqual({ label: 'Read', href: '/notices' })
    expect(toEmergencyBanner(on({ linkLabel: 'Read', linkUrl: 'https://example.test/x' }), now)?.link?.href).toBe('https://example.test/x')
    expect(toEmergencyBanner(on({ linkLabel: 'Read' }), now)?.link).toBeUndefined()
    expect(toEmergencyBanner(on({ linkUrl: '/notices' }), now)?.link).toBeUndefined()
    expect(toEmergencyBanner(on({ linkLabel: 'Read', linkUrl: 'javascript:alert(1)' }), now)?.link).toBeUndefined()
    expect(toEmergencyBanner(on({ linkLabel: 'Read', linkUrl: 'data:text/html,x' }), now)?.link).toBeUndefined()
  })
})

describe('bannerPublishProblems', () => {
  const codes = (d: Record<string, unknown> | null) => bannerPublishProblems(d, now).map((p) => p.code)
  it('has no problem for a banner that is off, however empty', () => {
    expect(codes(null)).toEqual([])
    expect(codes({ active: false, message: '', showUntil: '2020-01-01T00:00:00.000Z' })).toEqual([])
  })
  it('needs a message, a future end time (when given) and a whole button', () => {
    expect(codes(on())).toEqual([])
    expect(codes(on({ message: ' ' }))).toEqual(['BANNER_MESSAGE_MISSING'])
    expect(codes(on({ showUntil: '2026-11-29T09:00:00.000Z' }))).toEqual(['BANNER_UNTIL_PAST'])
    expect(codes(on({ showUntil: 'soon' }))).toEqual(['BANNER_UNTIL_INVALID'])
    expect(codes(on({ linkLabel: 'Read' }))).toEqual(['BANNER_BUTTON_INCOMPLETE'])
    expect(codes(on({ linkUrl: '/x' }))).toEqual(['BANNER_BUTTON_INCOMPLETE'])
    expect(codes(on({ linkLabel: 'Read', linkUrl: '/x', showUntil: '2026-11-30T00:00:00.000Z' }))).toEqual([])
  })
  it('reports every problem at once', () => {
    expect(codes(on({ message: '', showUntil: '2020-01-01T00:00:00.000Z', linkLabel: 'Read' }))).toEqual([
      'BANNER_MESSAGE_MISSING',
      'BANNER_UNTIL_PAST',
      'BANNER_BUTTON_INCOMPLETE',
    ])
  })
})
