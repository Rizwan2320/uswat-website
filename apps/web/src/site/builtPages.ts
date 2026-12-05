/**
 * The pages that are built on the website, as CMS records to create (slice 3be).
 *
 * The owner supplied the list of built pages on 2026-12-03 (27 departments, 51 programmes, the offices). The code holds
 * the pages themselves but not a record for each: a department profile has no name (the name comes from the CMS record),
 * and no database has more than a few. The account forms and their dropdowns list records, so until a record exists
 * for a page it cannot be chosen. This is the one list `scripts/seed-built-pages.ts` creates draft records from.
 *
 * Department names are the owner's, word for word. Programme and office names come from the code profiles (taken from the
 * university's own pages). Nothing here is published: a draft carries no claim, and publishing still needs a source.
 */
import { OFFICE_PROFILES, PAGE_PROFILES } from './offices/profiles'
import { departmentProfiles, disciplineProfiles } from './academics/profiles'

/** Department profile slug -> name, as in the owner's list. */
export const DEPARTMENT_NAMES: Record<string, string> = {
  dcst: 'Computer and Software Technology (DCST)',
  'allied-health-sciences': 'Allied Health Sciences',
  physics: 'Physics',
  chemistry: 'Chemistry',
  'mathematics-and-statistics': 'Mathematics and Statistics',
  botany: 'Botany',
  zoology: 'Zoology',
  'biotechnology-genetics-forensic-and-microbiology': 'Biotechnology, Genetics, Forensic and Microbiology',
  'psychological-studies': 'Psychological Studies',
  'agricultural-sciences-and-forestry': 'Agricultural Sciences and Forestry',
  geology: 'Geology',
  archaeology: 'Archaeology',
  'environmental-sciences': 'Environmental Sciences',
  'economics-and-development-studies': 'Economics and Development Studies',
  'english-and-foreign-languages': 'English and Foreign Languages',
  'management-commerce': 'Management and Commerce',
  'education-and-staff-training': 'Education and Staff Training',
  'home-economics': 'Home Economics',
  'islamic-and-arabic-studies': 'Islamic and Arabic Studies',
  'law-sharia': 'Law and Sharia',
  'media-and-communication-studies': 'Media and Communication Studies',
  'pakistan-studies': 'Pakistan Studies',
  pashto: 'Pashto',
  'social-and-gender-studies': 'Social and Gender Studies',
  'tourism-and-hospitality': 'Tourism and Hospitality',
  urdu: 'Urdu',
  'climate-change-and-disaster-management': 'Climate Change and Disaster Management',
}

export interface BuiltDepartment {
  slug: string
  name: string
}
export interface BuiltProgramme {
  slug: string
  name: string
  /** The slug of its department. */
  department: string
}
export interface BuiltOffice {
  slug: string
  name: string
  group: string
  /** The office word an account for its head holds; the page's short name when it has one. */
  ownerOffice: string
}

export interface BuiltPages {
  departments: BuiltDepartment[]
  programmes: BuiltProgramme[]
  offices: BuiltOffice[]
}

export function builtPages(): BuiltPages {
  const departments = departmentProfiles.map((p) => ({ slug: p.slug, name: DEPARTMENT_NAMES[p.slug] ?? '' }))
  const programmes = disciplineProfiles.map((p) => ({ slug: p.slug, name: p.name ?? `BS ${p.shortName}`, department: p.department }))
  // The registry of offices, and every page served at its own address from an office-style profile (the library, the QEC, the
  // campuses, the calendar, admissions and the rest, slice 3bk): each needs a record so its sections can be edited in the CMS.
  const offices = [...OFFICE_PROFILES, ...PAGE_PROFILES].map((p) => ({
    slug: p.slug,
    name: p.name,
    group: p.group,
    ownerOffice: p.shortName || p.name,
  }))
  return { departments, programmes, offices }
}
