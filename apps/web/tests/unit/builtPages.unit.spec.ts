import { describe, expect, it } from 'vitest'

import { departmentProfiles } from '../../src/site/academics/profiles'
import { builtPages } from '../../src/site/builtPages'

const pages = builtPages()

describe('the built pages catalogue (slice 3be)', () => {
  it('has the owner’s counts: 27 departments, 51 programmes, 29 offices', () => {
    expect(pages.departments).toHaveLength(27)
    expect(pages.programmes).toHaveLength(51)
    expect(pages.offices).toHaveLength(29)
  })

  it('names every department, taking the name from the owner’s list, and covers every department profile', () => {
    expect(pages.departments.every((d) => d.name.trim().length > 2)).toBe(true)
    expect(pages.departments.map((d) => d.slug).sort()).toEqual(departmentProfiles.map((d) => d.slug).sort())
  })

  it('links every programme to a department that is in the catalogue', () => {
    const slugs = new Set(pages.departments.map((d) => d.slug))
    expect(pages.programmes.filter((p) => !slugs.has(p.department)).map((p) => p.slug)).toEqual([])
  })

  it('has no repeated slug or name inside a kind', () => {
    for (const list of [pages.departments, pages.programmes, pages.offices]) {
      expect(new Set(list.map((x) => x.slug)).size).toBe(list.length)
      expect(new Set(list.map((x) => x.name.toLowerCase())).size).toBe(list.length)
    }
  })

  it('gives every office a group and an owner-office word', () => {
    expect(pages.offices.filter((o) => !o.group || !o.ownerOffice.trim()).map((o) => o.slug)).toEqual([])
  })

  it('includes the library and the quality enhancement cell among the offices', () => {
    const slugs = pages.offices.map((o) => o.slug)
    expect(slugs).toContain('central-library-office')
    expect(slugs).toContain('quality-enhancement-cell')
  })
})
