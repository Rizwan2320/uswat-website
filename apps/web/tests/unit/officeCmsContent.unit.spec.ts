import type { Field } from 'payload'
import { describe, expect, it } from 'vitest'

import { officePageContent, officeSections } from '../../src/collections/officeProfileToCms'
import { officePageContentField } from '../../src/collections/officePageContent'
import { plainTextProblem } from '../../src/governance/plainText'
import { mergeOfficeProfile } from '../../src/site/offices/cmsContent'
import { OFFICE_PROFILES, PAGE_PROFILES } from '../../src/site/offices/profiles'
import type { OfficeProfile } from '../../src/site/offices/types'

const ALL: OfficeProfile[] = [...OFFICE_PROFILES, ...PAGE_PROFILES]
const docOf = (p: OfficeProfile, extra: Record<string, unknown> = {}) => ({ id: 1, name: p.name, ...officePageContent(p), ...extra })

/** The words of a profile that the page shows, in the shape the merge returns them (ids and labels the CMS does not hold are left out). */
const shown = (p: OfficeProfile) => ({
  lead: p.lead,
  about: p.about ?? [],
  stats: (p.stats ?? []).map((s) => ({ value: String(s.value), label: s.label })),
  services: p.services ?? [],
  servicesTitle: p.servicesTitle,
  statements: p.statements ?? [],
  itemLists: (p.itemLists ?? []).map((l) => ({ title: l.title, items: l.items, note: l.note, short: l.short, href: l.href })),
  milestones: p.milestones ?? [],
  milestonesTitle: p.milestonesTitle,
  links: p.links ?? [],
  address: p.address,
  people: (p.people ?? []).map((x) => ({ name: x.name, title: x.title })),
  hours: p.hours,
  phones: (p.phones ?? []).map((x) => x.number),
  emails: p.emails ?? [],
})
describe('office pages driven by the CMS (slice 3bk)', () => {
  it('has 27 office profiles and 15 service-page profiles', () => {
    expect(OFFICE_PROFILES).toHaveLength(27)
    expect(PAGE_PROFILES).toHaveLength(15)
  })

  it('shows a page exactly as the profile has it when the record has nothing filled in', () => {
    for (const p of ALL) expect(mergeOfficeProfile(p, { id: 1, name: p.name })).toEqual(p)
    for (const p of ALL) expect(mergeOfficeProfile(p, null)).toBe(p)
  })

  it('gives back every section of every profile after it is saved to the record and merged (round trip)', () => {
    for (const p of ALL) {
      const merged = mergeOfficeProfile(p, docOf(p))
      expect(shown(merged), p.slug).toEqual(shown(p))
      expect(merged.name, p.slug).toBe(p.name)
    }
  })

  it('writes only sections the profile has: a profile with no services gives no services row', () => {
    const p = ALL.find((x) => !x.services?.length)!
    expect(officeSections(p).services).toBeUndefined()
    expect(Object.keys(officeSections(p)).length).toBeGreaterThan(0)
  })

  it('writes nothing a record refuses: every value is plain text and inside the field limits', () => {
    type Limits = { maxLength?: number; maxRows?: number; fields?: Field[]; name?: string }
    const check = (fields: Field[], value: Record<string, unknown>, where: string) => {
      for (const f of fields as (Field & Limits)[]) {
        if (!('name' in f) || !f.name) continue
        const v = value[f.name]
        if (v == null) continue
        const at = `${where}.${f.name}`
        if (f.type === 'array') {
          expect(Array.isArray(v), at).toBe(true)
          if (f.maxRows) expect((v as unknown[]).length, `${at} rows`).toBeLessThanOrEqual(f.maxRows)
          for (const row of v as Record<string, unknown>[]) check(f.fields, row, at)
        } else if (typeof v === 'string') {
          if (f.maxLength) expect(v.length, `${at} length`).toBeLessThanOrEqual(f.maxLength)
          // Link fields are checked as safe addresses (safeHrefValidate), not as plain text.
          if ((f.type === 'text' || f.type === 'textarea') && f.name !== 'href') expect(plainTextProblem(v), `${at} "${v.slice(0, 40)}"`).toBeNull()
        }
      }
    }
    const group = officePageContentField as Field & { fields: Field[] }
    for (const p of ALL) check(group.fields, officeSections(p), p.slug)
  })

  it('lets what the CMS holds replace the profile, section by section', () => {
    const p = ALL.find((x) => x.stats?.length && x.about?.length)!
    const doc = {
      id: 1,
      name: 'Renamed office',
      hours: 'Monday to Thursday, 9:00 to 14:00',
      phones: [{ number: '0946 000 111' }],
      emails: [{ email: 'office@example.invalid' }],
      pageContent: { lead: 'A new opening line.', about: [{ text: 'First.' }, { text: ' ' }, { text: 'Second.' }], stats: [{ value: '7', label: 'Rooms' }] },
    }
    const m = mergeOfficeProfile(p, doc)
    expect(m.name).toBe('Renamed office')
    expect(m.lead).toBe('A new opening line.')
    expect(m.about).toEqual(['First.', 'Second.'])
    expect(m.stats).toEqual([{ value: '7', label: 'Rooms' }])
    expect(m.hours).toBe('Monday to Thursday, 9:00 to 14:00')
    expect(m.phones).toEqual([{ number: '0946 000 111' }])
    expect(m.emails).toEqual(['office@example.invalid'])
    // Sections the record leaves empty keep the profile's.
    expect(m.people).toEqual(p.people)
    expect(m.sources).toEqual(p.sources)
  })

  it('ignores a row that is half filled and a link that is not safe', () => {
    const p = ALL.find((x) => x.links?.length)!
    const m = mergeOfficeProfile(p, {
      id: 1,
      name: p.name,
      pageContent: {
        stats: [{ value: '5', label: '' }],
        links: [{ label: 'Bad', href: 'javascript:alert(1)' }, { label: '', href: 'https://example.com/' }],
        milestones: [{ date: 'last year', title: 'No date' }],
        statements: [{ title: 'Vision', body: '' }],
      },
    })
    expect(m.stats).toEqual(p.stats)
    expect(m.links).toEqual(p.links)
    expect(m.milestones).toEqual(p.milestones)
    expect(m.statements).toEqual(p.statements)
  })

  it('splits a statement text on blank lines', () => {
    const p = ALL[0]
    const m = mergeOfficeProfile(p, { id: 1, name: p.name, pageContent: { statements: [{ title: 'Mission', body: 'One.\n\nTwo.\n\nThree.' }] } })
    expect(m.statements).toEqual([{ title: 'Mission', paragraphs: ['One.', 'Two.', 'Three.'] }])
  })
})
