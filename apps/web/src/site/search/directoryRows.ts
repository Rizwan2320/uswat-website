/* Rows for people, departments, programmes and offices, so search can find them next to news and notices. Pure: the cards come
   from the same public readers the People, Departments and Programmes pages use (published only, public read rules), so a row
   holds exactly what those pages already show. Nothing private is added here. */
import { OFFICE_PROFILES, PAGE_PROFILES } from '../offices/profiles'
import type { DepartmentCard, ProgrammeCard } from '../organisation/shape'
import type { PersonCard } from '../people/shape'

import type { Row } from './rank'

const join = (parts: (string | null | undefined)[]) => parts.filter((x): x is string => !!x && x.trim() !== '').join(' · ') || null
const enc = encodeURIComponent

export function personRow(c: PersonCard): Row {
  return { id: `person:${c.slug}`, type: 'people', href: `/people/${enc(c.slug)}`, title: c.name, description: join([c.designation, c.departmentName]), slug: c.slug, sample: c.sample }
}

export function departmentRow(c: DepartmentCard): Row {
  return { id: `department:${c.slug}`, type: 'departments', href: `/academics/departments/${enc(c.slug)}`, title: c.name, description: c.summary, slug: c.slug, sample: c.sample }
}

/** The programme's department is shown unless the page only had the "Other programmes" placeholder. */
export function programmeRow(c: ProgrammeCard): Row {
  const dept = c.departmentId === 'none' ? null : c.departmentName
  return { id: `programme:${c.slug}`, type: 'programmes', href: `/academics/programmes/${enc(c.slug)}`, title: c.name, description: join([c.level, c.duration, dept]), slug: c.slug, sample: c.sample }
}

/** Office pages (`/administration/{slug}`) and the site's own static pages (their own address), from the code profiles. */
export function staticRows(): Row[] {
  const offices = OFFICE_PROFILES.map<Row>((p) => ({ id: `office:${p.slug}`, type: 'offices', href: `/administration/${enc(p.slug)}`, title: p.name, description: p.lead, slug: p.slug }))
  const pages = PAGE_PROFILES.flatMap<Row>((p) =>
    p.path ? [{ id: `page:${p.slug}`, type: 'sitepages', href: p.path, title: p.name, description: p.lead, slug: p.slug }] : [],
  )
  return [...offices, ...pages]
}
