import { describe, expect, it } from 'vitest'

import { headChoices } from '../../src/governance/accounts'
import { dropSamples, isSampleName } from '../../src/governance/sampleRecords'

describe('Sample records in pickers (slice 3bh)', () => {
  it('recognises a leading word Sample, in any case, and nothing else', () => {
    expect(isSampleName('Sample Department of Physics')).toBe(true)
    expect(isSampleName('  sample office')).toBe(true)
    expect(isSampleName('Sampler Studies')).toBe(false)
    expect(isSampleName('A Sample Department')).toBe(false)
    expect(isSampleName(undefined)).toBe(false)
  })

  it('keeps only real rows when there are some, and every row when there are none', () => {
    const name = (r: { n: string }) => r.n
    expect(dropSamples([{ n: 'Sample A' }, { n: 'Physics' }], name)).toEqual([{ n: 'Physics' }])
    expect(dropSamples([{ n: 'Sample A' }, { n: 'Sample B' }], name)).toHaveLength(2)
    expect(dropSamples([], name)).toEqual([])
  })

  it('the head dropdown lists real departments and offices first and alone', () => {
    const departments = [
      { id: 1, name: 'Sample Department of Physics', published: true, office: 'x' },
      { id: 2, name: 'Physics', published: false, office: 'physics' },
    ]
    const offices = [{ id: 3, name: 'Sample Library', office: 'x' }]
    const labels = headChoices(departments, offices).map((c) => c.label)
    // departments drop their Sample row; the offices have no real one, so theirs stays
    expect(labels).toEqual(['Physics (draft)', 'Sample Library'])
  })
})
