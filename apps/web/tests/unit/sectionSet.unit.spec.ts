import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { departmentProfiles } from '../../src/site/academics/profiles'
import { DEPARTMENT_SECTIONS, PROGRAMME_SECTIONS, SOURCES_SECTION, departmentNav } from '../../src/site/academics/sectionSet'

const dir = join(__dirname, '../../src/site/academics')
const read = (f: string) => readFileSync(join(dir, f), 'utf8')

describe('the same sections on every department and programme page', () => {
  it('a department page has these sections, in this order (the DCST blueprint plus Postgraduate and Contact)', () => {
    expect(DEPARTMENT_SECTIONS.map((s) => s.id)).toEqual([
      'news', 'overview', 'programmes', 'postgraduate', 'labs', 'research', 'careers', 'student-life', 'people', 'alumni', 'faq', 'contact',
    ])
  })

  it('a programme page has these sections, in this order (the DCST programme blueprint)', () => {
    expect(PROGRAMME_SECTIONS.map((s) => s.id)).toEqual([
      'news', 'overview', 'why', 'outcomes', 'curriculum', 'tracks', 'careers', 'alumni', 'admission', 'faq',
    ])
  })

  it('the menu depends only on whether the profile has a source reference, never on which data a department has filled in', () => {
    expect(departmentNav(false)).toEqual(DEPARTMENT_SECTIONS)
    expect(departmentNav(true)).toEqual([...DEPARTMENT_SECTIONS, SOURCES_SECTION])
    expect(departmentNav(true).at(-1)?.id).toBe('sources')
  })

  it('every listed section exists in its template, so the menu cannot point at nothing', () => {
    const dept = read('RichDepartmentPage.tsx') + read('Alumni.tsx')
    for (const s of DEPARTMENT_SECTIONS) expect(dept, `department page, ${s.id}`).toContain(`id="${s.id}"`)
    expect(dept).toContain(`id="${SOURCES_SECTION.id}"`)
    const prog = read('RichDisciplinePage.tsx') + read('Alumni.tsx')
    for (const s of PROGRAMME_SECTIONS) expect(prog, `programme page, ${s.id}`).toContain(`id="${s.id}"`)
  })

  it('a section is never left out because it has no data: each one has an empty line in the template', () => {
    const dept = read('RichDepartmentPage.tsx')
    const prog = read('RichDisciplinePage.tsx')
    // postgraduate, labs, research, careers, student life, people, faq and contact on a department page
    expect((dept.match(/<Empty>/g) ?? []).length).toBeGreaterThanOrEqual(9)
    // why, outcomes, curriculum, tracks, careers and faq on a programme page
    expect((prog.match(/<Empty>/g) ?? []).length).toBeGreaterThanOrEqual(6)
    expect(read('Alumni.tsx')).toContain('<Empty>')
  })

  it('there is a department profile for the blueprint and it has no source reference (so no Sources section)', () => {
    const dcst = departmentProfiles.find((d) => d.slug === 'dcst')
    expect(dcst).toBeTruthy()
    expect(dcst?.reference).toBeUndefined()
  })
})
