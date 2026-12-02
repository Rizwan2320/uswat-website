import { describe, expect, it } from 'vitest'
import { MAX_PINNED, pinIsActive, pinnedWhere } from '../../src/governance/pinning'

const now = new Date('2026-12-07T05:00:00.000Z')

describe('pinIsActive', () => {
  it('is off unless ticked', () => {
    expect(pinIsActive(null, now)).toBe(false)
    expect(pinIsActive({}, now)).toBe(false)
    expect(pinIsActive({ pinToTop: false, pinUntil: '2027-01-01T00:00:00Z' }, now)).toBe(false)
    expect(pinIsActive({ pinToTop: null }, now)).toBe(false)
  })
  it('is on with no end date, or an end date still ahead', () => {
    expect(pinIsActive({ pinToTop: true }, now)).toBe(true)
    expect(pinIsActive({ pinToTop: true, pinUntil: null }, now)).toBe(true)
    expect(pinIsActive({ pinToTop: true, pinUntil: '' }, now)).toBe(true)
    expect(pinIsActive({ pinToTop: true, pinUntil: '2026-12-07T05:00:01.000Z' }, now)).toBe(true)
  })
  it('ends at the end time exactly, and stays ended', () => {
    expect(pinIsActive({ pinToTop: true, pinUntil: '2026-12-07T05:00:00.000Z' }, now)).toBe(false)
    expect(pinIsActive({ pinToTop: true, pinUntil: '2026-12-06T00:00:00.000Z' }, now)).toBe(false)
  })
  it('treats an unreadable end date as no end date (the editor ticked the box)', () => {
    expect(pinIsActive({ pinToTop: true, pinUntil: 'later' }, now)).toBe(true)
  })
  it('shows at most three', () => {
    expect(MAX_PINNED).toBe(3)
  })
})

describe('pinnedWhere', () => {
  it('asks for ticked and (no end or an end after now)', () => {
    expect(pinnedWhere(now)).toEqual({
      and: [
        { pinToTop: { equals: true } },
        { or: [{ pinUntil: { exists: false } }, { pinUntil: { greater_than: '2026-12-07T05:00:00.000Z' } }] },
      ],
    })
  })
})
