import { describe, expect, it } from 'vitest'

import { FEES, MERIT, isSample, provenanceComplete } from '../../src/site/calculators/config'
import { feeTotals, rupees } from '../../src/site/calculators/fee'
import { meritAggregate, parseMarks, type Entry } from '../../src/site/calculators/merit'
import { nav } from '../../src/site/content/nav'

const parts = [
  { key: 'a', label: 'A', weight: 10 },
  { key: 'b', label: 'B', weight: 40 },
  { key: 'c', label: 'C', weight: 50 },
]
const e = (o: string, t: string): Entry => ({ obtained: o, total: t })

describe('parseMarks', () => {
  it('accepts whole and decimal numbers, with Urdu or Persian digits', () => {
    expect(parseMarks('845')).toBe(845)
    expect(parseMarks(' 78.5 ')).toBe(78.5)
    expect(parseMarks('٨٤٥')).toBe(845)
    expect(parseMarks('۷۸٫۵')).toBe(78.5)
  })
  it('rejects anything else', () => {
    for (const bad of ['', 'abc', '-5', '1e3', '12,5', '1.', '.5', '5 5', '0x10']) expect(parseMarks(bad)).toBeNull()
  })
})

describe('meritAggregate', () => {
  it('is idle while nothing is typed', () => {
    expect(meritAggregate(parts, {})).toEqual({ state: 'idle' })
    expect(meritAggregate(parts, { a: e('', ''), b: e(' ', ''), c: e('', '') })).toEqual({ state: 'idle' })
  })
  it('weights the percentages and adds them up', () => {
    const r = meritAggregate(parts, { a: e('900', '1000'), b: e('800', '1000'), c: e('50', '100') })
    expect(r.state).toBe('ok')
    if (r.state === 'ok') {
      // 90% x 10% + 80% x 40% + 50% x 50% = 9 + 32 + 25
      expect(r.percent).toBe(66)
      expect(r.lines.map((l) => l.points)).toEqual([9, 32, 25])
      expect(r.lines.map((l) => l.percent)).toEqual([90, 80, 50])
    }
  })
  it('rounds to two decimals without drifting', () => {
    const r = meritAggregate(parts, { a: e('1', '3'), b: e('1', '3'), c: e('1', '3') })
    expect(r.state === 'ok' && r.percent).toBe(33.33)
    const full = meritAggregate(parts, { a: e('1100', '1100'), b: e('1100', '1100'), c: e('100', '100') })
    expect(full.state === 'ok' && full.percent).toBe(100)
  })
  it('accepts a part scored out of any total', () => {
    const r = meritAggregate(parts, { a: e('550', '1100'), b: e('550', '1100'), c: e('50', '100') })
    expect(r.state === 'ok' && r.percent).toBe(50)
  })
  it('names every field that cannot be used', () => {
    const r = meritAggregate(parts, { a: e('', '1100'), b: e('1200', '1100'), c: e('x', '0') })
    expect(r.state).toBe('problems')
    if (r.state === 'problems') {
      expect(r.problems).toEqual([
        { key: 'a', field: 'obtained', code: 'missing' },
        { key: 'b', field: 'obtained', code: 'overTotal' },
        { key: 'c', field: 'obtained', code: 'notNumber' },
        { key: 'c', field: 'total', code: 'zeroTotal' },
      ])
    }
  })
  it('refuses a huge number and a part left half empty', () => {
    const r = meritAggregate(parts, { a: e('99999999', '100'), b: e('5', ''), c: e('5', '10') })
    expect(r.state).toBe('problems')
    if (r.state === 'problems') {
      expect(r.problems).toContainEqual({ key: 'a', field: 'obtained', code: 'tooBig' })
      expect(r.problems).toContainEqual({ key: 'b', field: 'total', code: 'missing' })
    }
  })
  it('gives no aggregate when any part has a problem', () => {
    expect(meritAggregate(parts, { a: e('1', '2'), b: e('1', '2'), c: e('', '') }).state).toBe('problems')
  })
})

describe('feeTotals', () => {
  const row = { id: 'x', name: 'X', semesters: 8, admission: 10000, tuition: 20000, other: 5000 }
  it('charges the admission fee once', () => {
    expect(feeTotals(row)).toEqual({ admission: 10000, tuition: 20000, other: 5000, first: 35000, later: 25000, whole: 210000, semesters: 8 })
  })
  it('has no later semester for a one-semester programme', () => {
    const t = feeTotals({ ...row, semesters: 1 })
    expect(t.later).toBeNull()
    expect(t.whole).toBe(t.first)
  })
  it('writes rupees with separators', () => {
    expect(rupees(210000)).toBe('Rs 210,000')
    expect(rupees(0)).toBe('Rs 0')
  })
})

describe('the numbers are labelled Sample until verified with a source', () => {
  it('ships as Sample today', () => {
    expect(isSample(MERIT.provenance)).toBe(true)
    expect(isSample(FEES.provenance)).toBe(true)
  })
  it('drops the label only with verified, an https source and a date', () => {
    expect(provenanceComplete({ verified: true })).toBe(false)
    expect(provenanceComplete({ verified: true, source: 'http://x.example/a.pdf', verifiedAt: '2026-12-01' })).toBe(false)
    expect(provenanceComplete({ verified: true, source: 'https://uswat.edu.pk/a.pdf', verifiedAt: 'Dec 2026' })).toBe(false)
    expect(provenanceComplete({ verified: false, source: 'https://uswat.edu.pk/a.pdf', verifiedAt: '2026-12-01' })).toBe(false)
    expect(provenanceComplete({ verified: true, source: 'https://uswat.edu.pk/a.pdf', verifiedAt: '2026-12-01' })).toBe(true)
  })
  it('keeps the guard on whatever is in the config', () => {
    for (const p of [MERIT.provenance, FEES.provenance]) if (p.verified) expect(provenanceComplete(p)).toBe(true)
  })
})

describe('the config', () => {
  it('has merit weights that add up to 100', () => {
    expect(MERIT.parts.reduce((s, p) => s + p.weight, 0)).toBe(100)
    expect(new Set(MERIT.parts.map((p) => p.key)).size).toBe(MERIT.parts.length)
  })
  it('has fee rows with distinct ids and sensible numbers', () => {
    expect(new Set(FEES.rows.map((r) => r.id)).size).toBe(FEES.rows.length)
    for (const r of FEES.rows) {
      expect(r.semesters).toBeGreaterThanOrEqual(1)
      for (const n of [r.admission, r.tuition, r.other]) expect(Number.isInteger(n) && n >= 0).toBe(true)
    }
  })
})

describe('the menu', () => {
  it('lists the calculators once, under Admissions', () => {
    const adm = nav.find((n) => n.label === 'Admissions')
    expect(adm?.children?.filter((c) => c.href === '/admissions/calculators')).toHaveLength(1)
  })
})
