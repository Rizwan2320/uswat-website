import { describe, expect, it } from 'vitest'

import { departmentProfiles, disciplineProfiles } from '../../src/site/academics/profiles'
import { PG_STATUS_LABEL, POSTGRADUATE, postgraduateOf, postgraduateTotal } from '../../src/site/academics/profiles/postgraduate'

/* 2026-11-29: the postgraduate degrees that department pages name, shown as a band on the department page and as one list at /academics/postgraduate. */
describe('postgraduate degrees named on department pages', () => {
  const entries = Object.entries(POSTGRADUATE)

  it('has 38 entries across 17 departments, each under a real department', () => {
    expect(entries).toHaveLength(17)
    expect(postgraduateTotal()).toBe(38)
    const real = new Set(departmentProfiles.map((d) => d.slug))
    for (const [slug] of entries) expect(real.has(slug), slug).toBe(true)
  })

  it('names each degree once per department, with a known status and a level', () => {
    for (const [slug, items] of entries) {
      expect(new Set(items.map((i) => i.name)).size, slug).toBe(items.length)
      for (const i of items) {
        expect(Object.keys(PG_STATUS_LABEL), `${slug} ${i.name}`).toContain(i.status)
        expect(i.level.length).toBeGreaterThan(1)
        expect(i.name.length).toBeGreaterThan(6)
        expect(`${i.name} ${i.note ?? ''}`, i.name).not.toMatch(/sample|lorem|tbd/i)
      }
    }
  })

  it('links an entry to a programme page only when that page exists in the same department', () => {
    for (const [slug, items] of entries)
      for (const i of items.filter((x) => x.programme)) {
        const d = disciplineProfiles.find((p) => p.slug === i.programme)
        expect(d, `${slug} ${i.programme}`).toBeTruthy()
        expect(d!.department, i.programme).toBe(slug)
      }
  })

  it('shows on a department page only the degrees without a page of their own', () => {
    expect(postgraduateOf('management-commerce')).toEqual([])
    expect(postgraduateOf('environmental-sciences').map((i) => i.level)).toEqual(['MS/MPhil', 'PhD'])
    expect(postgraduateOf('urdu')).toEqual([])
    expect(postgraduateOf('economics-and-development-studies')).toHaveLength(4)
  })

  it('does not call a planned or in-preparation degree offered', () => {
    for (const [, items] of entries)
      for (const i of items.filter((x) => x.status !== 'listed')) expect(PG_STATUS_LABEL[i.status]).toMatch(/preparation|Planned/)
    expect(POSTGRADUATE.physics.every((i) => i.status === 'planned')).toBe(true)
    expect(POSTGRADUATE['tourism-and-hospitality'].every((i) => i.status === 'planned')).toBe(true)
    expect(POSTGRADUATE['economics-and-development-studies'].every((i) => i.status === 'in-preparation')).toBe(true)
  })
})
