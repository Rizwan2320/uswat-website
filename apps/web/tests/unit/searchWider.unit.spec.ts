import { describe, expect, it } from 'vitest'

import { departmentRow, personRow, programmeRow, staticRows } from '../../src/site/search/directoryRows'
import { ENDED_PENALTY, endedLabel, rank, type Row } from '../../src/site/search/rank'
import { FILTERS, rowToHit, TYPE_PARAMS, typeLabel } from '../../src/site/search/shape'

const now = new Date('2026-12-04T10:00:00.000Z')
const row = (o: Partial<Row> & { title: string }): Row => ({ id: o.title, type: 'jobs', href: `/jobs/${o.title}`, description: null, slug: o.title.toLowerCase().replace(/\s+/g, '-'), ...o })

describe('endedLabel', () => {
  it('says Closed for a job or tender past its date', () => {
    expect(endedLabel({ type: 'jobs', endsAt: '2026-12-01T00:00:00.000Z' }, now)).toBe('Closed')
    expect(endedLabel({ type: 'tenders', endsAt: '2026-12-04T10:00:00.000Z' }, now)).toBe('Closed')
  })
  it('says Ended for an event past its end and Archived for anything the sweep archived', () => {
    expect(endedLabel({ type: 'events', endsAt: '2026-11-01T00:00:00.000Z' }, now)).toBe('Ended')
    expect(endedLabel({ type: 'notices', archived: true }, now)).toBe('Archived')
    expect(endedLabel({ type: 'events', archived: true, endsAt: '2027-01-01T00:00:00.000Z' }, now)).toBe('Archived')
  })
  it('says nothing for a live record, one with no end date, or a date still ahead', () => {
    expect(endedLabel({ type: 'jobs' }, now)).toBeNull()
    expect(endedLabel({ type: 'jobs', endsAt: null }, now)).toBeNull()
    expect(endedLabel({ type: 'jobs', endsAt: '2027-01-01T00:00:00.000Z' }, now)).toBeNull()
    expect(endedLabel({ type: 'jobs', endsAt: 'not a date' }, now)).toBeNull()
  })
})

describe('ranking an ended record', () => {
  it('puts a live record first when the relevance is equal (alphabetical order would put the ended one first)', () => {
    const rows = [row({ title: 'Analyst closed', endsAt: '2026-11-01T00:00:00.000Z' }), row({ title: 'Analyst open', endsAt: '2027-01-01T00:00:00.000Z' })]
    expect(rank(rows, 'analyst', undefined, now).rows.map((r) => r.title)).toEqual(['Analyst open', 'Analyst closed'])
  })
  it('still keeps the ended record in the results', () => {
    expect(rank([row({ title: 'Old tender', type: 'tenders', endsAt: '2026-01-01T00:00:00.000Z' })], 'tender', undefined, now).rows).toHaveLength(1)
  })
  it('lets a much better match win over a live record that only mentions the word', () => {
    const ended = row({ title: 'Water tender', type: 'tenders', endsAt: '2026-01-01T00:00:00.000Z' })
    const live = row({ title: 'Notice', type: 'notices', description: 'about the water tender in passing' })
    expect(rank([live, ended], 'water tender', undefined, now).rows[0]!.title).toBe('Water tender')
    expect(ENDED_PENALTY).toBeLessThan(10)
  })
})

describe('directory rows', () => {
  const person = { id: 1, slug: 'ayesha-khan', name: 'Dr. Ayesha Khan', designation: 'Professor', departmentSlug: 'physics', departmentName: 'Physics', photo: { src: '/x.png', alt: 'a' }, sample: true }
  it('a person row holds the name, designation and department, and nothing else of the person', () => {
    const r = personRow(person)
    expect(r).toMatchObject({ type: 'people', href: '/people/ayesha-khan', title: 'Dr. Ayesha Khan', description: 'Professor · Physics', sample: true })
    expect(JSON.stringify(r)).not.toMatch(/x\.png|photo|email|@/)
  })
  it('leaves out a missing designation or department instead of printing "null"', () => {
    expect(personRow({ ...person, designation: null, departmentName: null }).description).toBeNull()
    expect(personRow({ ...person, designation: null }).description).toBe('Physics')
  })
  it('encodes a slug that needs it', () => {
    expect(personRow({ ...person, slug: 'a b/c' }).href).toBe('/people/a%20b%2Fc')
  })
  it('department and programme rows point at their pages', () => {
    expect(departmentRow({ id: 2, name: 'Physics', slug: 'physics', summary: 'Study of matter', groupId: 'g', groupName: 'G', sample: false })).toMatchObject({ type: 'departments', href: '/academics/departments/physics', description: 'Study of matter' })
    const p = { id: 3, name: 'BS Physics', slug: 'bs-physics', level: 'BS', duration: '4 years', campus: null, departmentId: '2', departmentName: 'Physics', sample: false }
    expect(programmeRow(p)).toMatchObject({ type: 'programmes', href: '/academics/programmes/bs-physics', description: 'BS · 4 years · Physics' })
    expect(programmeRow({ ...p, departmentId: 'none', departmentName: 'Other programmes' }).description).toBe('BS · 4 years')
  })
  it('office and built-in page rows have unique ids, real addresses and a title', () => {
    const rows = staticRows()
    expect(rows.length).toBeGreaterThan(30)
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
    for (const r of rows) {
      expect(r.title, String(r.id)).toBeTruthy()
      expect(r.href, String(r.id)).toMatch(/^\/[a-z0-9]/)
      expect(['offices', 'sitepages']).toContain(r.type)
    }
    expect(rows.some((r) => r.href === '/administration/university-advancement-financial-aid-office')).toBe(true)
    expect(rows.some((r) => r.href === '/downloads')).toBe(true)
  })
})

describe('filters and labels', () => {
  it('every filter has the kinds it means, and every kind has a label', () => {
    for (const f of FILTERS.filter((x) => x.key)) expect(TYPE_PARAMS[f.key], f.key).toBeTruthy()
    for (const kinds of Object.values(TYPE_PARAMS)) for (const k of kinds) expect(typeLabel(k), k).toBeTruthy()
  })
  it('no kind belongs to two filters', () => {
    const all = Object.values(TYPE_PARAMS).flat()
    expect(new Set(all).size).toBe(all.length)
  })
  it('a hit carries the ended label and the sample flag', () => {
    const h = rowToHit(row({ title: 'Closed job', endsAt: '2026-01-01T00:00:00.000Z', sample: true }), now)
    expect(h).toMatchObject({ ended: 'Closed', sample: true, type: 'Job' })
  })
})

describe('the folded-text memory', () => {
  it('gives the same answer the second time, and follows a change of text or of end date', () => {
    const a = row({ title: 'Fee notice', endsAt: null })
    expect(rank([a], 'fee', undefined, now).rows).toHaveLength(1)
    expect(rank([a], 'fee', undefined, now).rows).toHaveLength(1)
    expect(rank([{ ...a, title: 'Hostel notice', slug: 'hostel-notice' }], 'fee', undefined, now).rows).toHaveLength(0)
    const ended = { ...a, endsAt: '2026-01-01T00:00:00.000Z' }
    expect(rank([ended, row({ title: 'Fee notice b', endsAt: null })], 'fee', undefined, now).rows.map((r) => r.title)).toEqual(['Fee notice b', 'Fee notice'])
  })
})
