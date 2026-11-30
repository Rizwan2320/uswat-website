import { describe, expect, it } from 'vitest'

import { disciplineProfiles, profileForDiscipline } from '../../src/site/academics/profiles'
import { programmeDisplayName } from '../../src/site/academics/programmeName'
import { toProgrammeCard } from '../../src/site/organisation/shape'

const cs = profileForDiscipline('bs-computer-science')!

describe('programmeDisplayName: the full name, never the abbreviation alone', () => {
  it('every programme profile carries a full name, not a bare abbreviation such as "BS CS" or "DS"', () => {
    for (const d of disciplineProfiles) {
      expect(d.name, d.slug).toBeTruthy()
      expect(d.name, d.slug).not.toMatch(/^(BS\s+)?[A-Z]{2,4}$/)
    }
  })

  it('shows the profile name when the stored name is missing or only the abbreviation', () => {
    expect(programmeDisplayName(undefined, cs)).toBe('BS Computer Science')
    expect(programmeDisplayName('', cs)).toBe('BS Computer Science')
    expect(programmeDisplayName('BS CS', cs)).toBe('BS Computer Science')
    expect(programmeDisplayName('cs', cs)).toBe('BS Computer Science')
  })

  it('keeps a name an editor wrote on purpose', () => {
    expect(programmeDisplayName('BS Computing', cs)).toBe('BS Computing')
    expect(programmeDisplayName('BS Computer Science', cs)).toBe('BS Computer Science')
  })

  it('without a profile it returns the stored name, or an empty string', () => {
    expect(programmeDisplayName('BS Sample', null)).toBe('BS Sample')
    expect(programmeDisplayName(null, undefined)).toBe('')
  })

  it('a programme card built from an old stored record shows the full name', () => {
    const card = toProgrammeCard({ id: 1, name: 'BS DS', slug: 'bs-data-science', level: 'BS', duration: '4 years' })
    expect(card?.name).toBe('BS Data Science')
    const other = toProgrammeCard({ id: 2, name: 'BS Anything', slug: 'not-a-profile' })
    expect(other?.name).toBe('BS Anything')
  })
})
