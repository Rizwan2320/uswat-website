import { describe, expect, it } from 'vitest'

import { calculatorPublishProblems, CALC_LIMITS, dayOf, feeRowProblems, meritPartProblems, type CalculatorsData } from '../../src/governance/calculators'
import { FEES, MERIT } from '../../src/site/calculators/config'
import { SAMPLE_VIEW, toCalculators } from '../../src/site/calculators/map'

const NOW = new Date('2026-12-04T10:00:00Z')
const PARTS = [
  { label: 'Matric', weight: 10 },
  { label: 'Intermediate', weight: 40 },
  { label: 'Entry test', weight: 50 },
]
const ROWS = [{ name: 'BS programmes', semesters: 8, admission: 15000, tuition: 25000, other: 4000 }]
const codes = (d: CalculatorsData) => calculatorPublishProblems(d, NOW).map((p) => p.code)

describe('publishing the calculators (rules, no database)', () => {
  it('an empty or missing global publishes: it means "use the Sample numbers"', () => {
    expect(codes({})).toEqual([])
    expect(calculatorPublishProblems(null, NOW)).toEqual([])
    expect(codes({ meritParts: [], feeRows: [] })).toEqual([])
  })

  it('well formed numbers publish without being official (the site then keeps the Sample label)', () => {
    expect(codes({ meritParts: PARTS, feeRows: ROWS })).toEqual([])
  })

  it('the merit shares must add up to 100, and say what they add up to', () => {
    const problems = calculatorPublishProblems({ meritParts: [{ label: 'A', weight: 60 }, { label: 'B', weight: 30 }] }, NOW)
    expect(problems.map((p) => p.code)).toEqual(['MERIT_WEIGHTS'])
    expect(problems[0]!.message).toContain('90')
    expect(meritPartProblems([{ label: 'A', weight: 33.3 }, { label: 'B', weight: 33.3 }, { label: 'C', weight: 33.4 }])).toEqual([])
  })

  it('refuses a part without a name or with a share outside 0 to 100', () => {
    for (const bad of [{ label: '', weight: 100 }, { label: '   ', weight: 100 }, { label: 'X', weight: 0 }, { label: 'X', weight: -5 }, { label: 'X', weight: 101 }, { label: 'X', weight: null }, { label: 'X' }, { label: 'x'.repeat(CALC_LIMITS.label + 1), weight: 100 }])
      expect(meritPartProblems([bad]).map((p) => p.code), JSON.stringify(bad)).toContain('MERIT_PART_INVALID')
  })

  it('refuses more than 8 merit parts and more than 30 fee rows', () => {
    expect(meritPartProblems(Array.from({ length: 9 }, () => ({ label: 'P', weight: 100 / 9 }))).map((p) => p.code)).toEqual(['MERIT_PART_INVALID'])
    expect(feeRowProblems(Array.from({ length: 31 }, () => ROWS[0]!)).map((p) => p.code)).toEqual(['FEES_ROW_INVALID'])
  })

  it('fee rows need a name, whole semesters from 1 to 20 and whole rupees from 0', () => {
    expect(feeRowProblems(ROWS)).toEqual([])
    expect(feeRowProblems([{ ...ROWS[0]!, tuition: 0, other: 0, admission: 0 }])).toEqual([])
    for (const bad of [
      { ...ROWS[0]!, name: '' },
      { ...ROWS[0]!, semesters: 0 },
      { ...ROWS[0]!, semesters: 21 },
      { ...ROWS[0]!, semesters: 2.5 },
      { ...ROWS[0]!, admission: -1 },
      { ...ROWS[0]!, tuition: 100.5 },
      { ...ROWS[0]!, other: null },
      { ...ROWS[0]!, tuition: CALC_LIMITS.amount + 1 },
    ])
      expect(feeRowProblems([bad]).map((p) => p.code), JSON.stringify(bad)).toEqual(['FEES_ROW_INVALID'])
  })

  it('"official" needs numbers, an https source and a real, non-future date', () => {
    const official = { meritParts: PARTS, meritVerified: true, meritSource: 'https://uswat.edu.pk/rules.pdf', meritVerifiedAt: '2026-12-01T00:00:00.000Z' }
    expect(codes(official)).toEqual([])
    expect(codes({ ...official, meritSource: '' })).toEqual(['MERIT_SOURCE'])
    expect(codes({ ...official, meritSource: 'http://uswat.edu.pk/rules.pdf' })).toEqual(['MERIT_SOURCE'])
    expect(codes({ ...official, meritSource: 'a letter of 1 December' })).toEqual(['MERIT_SOURCE'])
    expect(codes({ ...official, meritVerifiedAt: null })).toEqual(['MERIT_DATE'])
    expect(codes({ ...official, meritVerifiedAt: 'not a date' })).toEqual(['MERIT_DATE'])
    expect(codes({ ...official, meritVerifiedAt: '2027-02-01T00:00:00.000Z' })).toEqual(['MERIT_DATE'])
    expect(codes({ ...official, meritParts: [] })).toEqual(['MERIT_OFFICIAL_EMPTY'])
    const fees = { feeRows: ROWS, feesVerified: true, feesSource: 'https://uswat.edu.pk/fee.pdf', feesVerifiedAt: '2026-12-02' }
    expect(codes(fees)).toEqual([])
    expect(codes({ ...fees, feesSource: undefined, feesVerifiedAt: undefined })).toEqual(['FEES_SOURCE', 'FEES_DATE'])
    expect(codes({ ...fees, feeRows: [] })).toEqual(['FEES_OFFICIAL_EMPTY'])
  })

  it('does not ask for a source while "official" is off', () => {
    expect(codes({ meritParts: PARTS, meritVerified: false, meritSource: '', feeRows: ROWS, feesVerified: null })).toEqual([])
  })

  it('reads a stored date as its day', () => {
    expect(dayOf('2026-12-01T00:00:00.000Z')).toBe('2026-12-01')
    expect(dayOf('2026-12-01')).toBe('2026-12-01')
    expect(dayOf('')).toBeNull()
    expect(dayOf(null)).toBeNull()
    expect(dayOf('soon')).toBeNull()
  })
})

describe('what the site uses (the mapper)', () => {
  it('no document, or empty lists: the Sample numbers, labelled Sample', () => {
    expect(toCalculators(null)).toBe(SAMPLE_VIEW)
    expect(toCalculators(undefined)).toBe(SAMPLE_VIEW)
    const v = toCalculators({ meritParts: [], feeRows: [], meritVerified: true, meritSource: 'https://x.pk/a', meritVerifiedAt: '2026-12-01' })
    expect(v.merit).toBe(MERIT)
    expect(v.fees).toBe(FEES)
    expect(v.merit.provenance.verified).toBe(false)
  })

  it('typed numbers are used and stay Sample until they are official with a source and a date', () => {
    const v = toCalculators({ meritParts: PARTS, feeRows: ROWS })
    expect(v.merit.parts.map((p) => [p.key, p.label, p.weight])).toEqual([['part1', 'Matric', 10], ['part2', 'Intermediate', 40], ['part3', 'Entry test', 50]])
    expect(v.fees.rows).toEqual([{ id: 'row1', name: 'BS programmes', semesters: 8, admission: 15000, tuition: 25000, other: 4000 }])
    expect(v.merit.provenance).toEqual({ verified: false })
    expect(v.fees.provenance).toEqual({ verified: false })
  })

  it('official with a source and a date drops the Sample label, each calculator on its own', () => {
    const v = toCalculators({ meritParts: PARTS, meritVerified: true, meritSource: ' https://uswat.edu.pk/rules.pdf ', meritVerifiedAt: '2026-12-01T00:00:00.000Z', feeRows: ROWS })
    expect(v.merit.provenance).toEqual({ verified: true, source: 'https://uswat.edu.pk/rules.pdf', verifiedAt: '2026-12-01' })
    expect(v.fees.provenance).toEqual({ verified: false })
  })

  it('"official" without an https source or without a date still shows as Sample (a saved draft cannot fake it)', () => {
    expect(toCalculators({ meritParts: PARTS, meritVerified: true, meritSource: 'a letter', meritVerifiedAt: '2026-12-01' }).merit.provenance.verified).toBe(false)
    expect(toCalculators({ meritParts: PARTS, meritVerified: true, meritSource: 'https://x.pk/a' }).merit.provenance.verified).toBe(false)
  })

  it('a calculator with any bad row keeps its Sample numbers; the other is not affected', () => {
    const v = toCalculators({ meritParts: [{ label: 'A', weight: 60 }], feeRows: ROWS, feesVerified: true, feesSource: 'https://x.pk/f', feesVerifiedAt: '2026-12-01' })
    expect(v.merit).toBe(MERIT)
    expect(v.fees.rows[0]!.name).toBe('BS programmes')
    expect(v.fees.provenance.verified).toBe(true)
    expect(toCalculators({ meritParts: PARTS, feeRows: [{ ...ROWS[0]!, semesters: 0 }] }).fees).toBe(FEES)
  })

  it('ignores empty slots and trims names; a number stored as text is not trusted', () => {
    const v = toCalculators({ meritParts: [null, { label: '  Intermediate ', weight: 100 }, null] })
    expect(v.merit.parts).toEqual([{ key: 'part1', label: 'Intermediate', weight: 100 }])
    expect(toCalculators({ meritParts: [{ label: 'Intermediate', weight: '100' as unknown as number }] }).merit).toBe(MERIT)
  })
})
