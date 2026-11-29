import { describe, expect, it } from 'vitest'

import { ALUMNI_SLUG_RE, slugOf, uniqueAlumniSlugs } from '../../src/utilities/alumniSlug'
import { alumniMeta, alumniPagePath } from '../../src/site/content/alumni'
import { HOME_ALUMNI_CARDS } from '../../src/site/components/AlumniShowcase'
import { ALUMNI_WORKS } from '../../src/governance/homeContent'

describe('alumni page addresses', () => {
  it('makes lower-case words joined by single hyphens', () => {
    expect(slugOf('Mapping Groundwater Recharge Zones: Along the Swat River!')).toBe('mapping-groundwater-recharge-zones-along-the-swat-river')
    expect(slugOf('  Café  --  Zürich ')).toBe('cafe-zurich')
    expect(slugOf('شعبہ')).toBe('')
    expect(slugOf(null)).toBe('')
    expect(slugOf('x'.repeat(200)).length).toBeLessThanOrEqual(80)
  })
  it('keeps a valid typed slug, otherwise uses the title, the name, then a number; duplicates get -2, -3', () => {
    expect(
      uniqueAlumniSlugs([
        { slug: 'typed-one', title: 'Ignored' },
        { slug: 'Not valid', title: 'From Title' },
        { title: 'From Title' },
        { title: 'From Title' },
        { title: 'شعبہ', name: 'Ada Khan' },
        { title: 'شعبہ', name: 'شعبہ' },
      ]),
    ).toEqual(['typed-one', 'from-title', 'from-title-2', 'from-title-3', 'ada-khan', 'alumni-6'])
    for (const s of uniqueAlumniSlugs([{ title: 'A' }, { title: 'A' }])) expect(ALUMNI_SLUG_RE.test(s)).toBe(true)
  })
  it('builds the page address and the line under the name', () => {
    expect(alumniPagePath('a-b')).toBe('/alumni/research/a-b')
    expect(alumniMeta({ department: 'Geology', year: 2024 })).toBe('Geology · 2024')
    expect(alumniMeta({ department: '', year: 2024 })).toBe('2024')
    expect(alumniMeta({ department: ' Geology ', year: null })).toBe('Geology')
    expect(alumniMeta({ department: '', year: null })).toBe('')
  })
  it('the site and the admin agree on how many works show on the home page', () => {
    expect(HOME_ALUMNI_CARDS).toBe(ALUMNI_WORKS.onHome)
  })
})
