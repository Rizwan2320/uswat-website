import { departmentProfiles } from '../../academics/profiles'
import { PG_STATUS_LABEL, POSTGRADUATE, postgraduateTotal } from '../../academics/profiles/postgraduate'
import { officeBanner, officeHero } from '../art'
import type { OfficeProfile } from '../types'

/* Postgraduate programmes. FROM THE UNIVERSITY'S DEPARTMENT PAGES (the same ones each department profile cites; read 2026-11-27, saved copies dated 2026-11-06). The list is built
   from `academics/profiles/postgraduate.ts`: every MS, MSc, MPhil and PhD, the MBA and EMBA, and the Geomatics diploma that a department's page names, under that department,
   with the page's own word for whether the degree is offered (listed), in preparation or planned. No page gives a course list, fee, seat number or intake date for them.
   The "Open the university's page" button goes to the university's admission rules page, which is not a source of these entries. */

const ADMISSION_RULES = 'https://uswat.edu.pk/admission-rules/'

const nameOf = (d: { fullName?: string; shortName: string }) => d.fullName ?? `Department of ${d.shortName}`
const byName = new Map(departmentProfiles.map((d) => [d.slug, d]))
const departments = Object.keys(POSTGRADUATE)
  .map((slug) => ({ slug, dept: byName.get(slug)! }))
  .sort((a, b) => nameOf(a.dept).localeCompare(nameOf(b.dept)))

const notYetOffered = Object.values(POSTGRADUATE).flat().filter((i) => i.status !== 'listed').length

export const postgraduateProgrammes: OfficeProfile = {
  slug: 'postgraduate-programmes',
  path: '/academics/postgraduate',
  trail: [{ label: 'Academics', href: '/academics' }],
  lists: [],
  group: 'Academic services',
  name: 'Postgraduate Programmes',
  shortName: 'Postgraduate',
  lead: 'The MS, MPhil and PhD degrees, the MBA and one diploma that the university’s department pages name, listed by department.',
  banner: officeBanner('postgraduate-programmes', 'Postgraduate programmes. University of Swat.'),
  hero: officeHero('postgraduate-programmes'),
  about: [
    'Each department’s page names the degrees it runs or plans beyond the BS. They are gathered here so that a graduate can see them in one place. Under each department, a degree with no mark is one the department’s page lists; the others are marked “in preparation” or “planned, not yet offered”, as the page words it.',
    'The pages give no course list, fee, seat number or intake date for these degrees, so none is shown. Entry rules are on the department’s own page, in its questions, where the department states them. The admissions notices announce each intake.',
  ],
  stats: [
    { value: postgraduateTotal(), label: 'postgraduate degrees named on department pages' },
    { value: departments.length, label: 'departments that name them' },
    { value: notYetOffered, label: 'in preparation or planned, not yet offered' },
  ],
  itemLists: departments.map(({ slug, dept }) => {
    const items = POSTGRADUATE[slug]
    const notes = items.filter((i) => i.note).map((i) => (items.length > 1 ? `${i.name}: ${i.note}` : i.note!))
    return {
      title: nameOf(dept),
      items: items.map((i) => (i.status === 'listed' ? i.name : `${i.name} (${PG_STATUS_LABEL[i.status].toLowerCase()})`)),
      ...(notes.length ? { note: notes.join(' ') } : {}),
    }
  }),
  people: [],
  links: [
    { label: 'Departments', href: '/academics/departments' },
    { label: 'Programmes', href: '/academics/programmes' },
    { label: 'Notices', href: '/notices' },
  ],
  officialPage: ADMISSION_RULES,
  sources: departments.map(({ dept }) => ({ label: `${nameOf(dept)} page, University of Swat`, url: dept.reference!.sources[0].url })),
  verifiedAt: '2026-11-06',
  openPoints: [
    'The pages name these degrees but give no course list, fee, seat number or intake date; none is shown here.',
    'Where the pages are not specific, the entry says only what they say: Environmental Sciences names “MS/MPhil” and “PhD” under the department, Chemistry links a PhD page that is not summarised, and Physics links an MPhil and PhD page while listing the MS and MPhil as intended.',
    'The Education page says its PhD is planned from spring 2025 and does not say whether it has started. The Economics and Development Studies page says its MPhil and PhD programmes are in preparation, and also records a Board of Studies recommendation from 2021.',
    'The Tourism and Hospitality page calls an MPhil and a PhD an aim and gives no date.',
    'A web search was not used for these entries: they come from the saved copies of the university’s own pages, and the live pages were not re-read.',
  ],
}
