/**
 * The sections of a department page and of a programme page. The DCST pages are the blueprint for the CMS dashboard that every
 * department uses, so every department page has the same sections and every programme page has the same sections, whether or
 * not the department has filled them in yet. A section with no data shows a short "not added yet" line (see `Empty` in blocks.tsx),
 * it is never hidden. The page and its in-page menu both read these lists.
 */

export type SectionItem = { id: string; label: string }

export const DEPARTMENT_SECTIONS: SectionItem[] = [
  { id: 'news', label: 'News and notices' },
  { id: 'overview', label: 'Overview' },
  { id: 'programmes', label: 'Programmes' },
  { id: 'postgraduate', label: 'Postgraduate' },
  { id: 'labs', label: 'Laboratories' },
  { id: 'research', label: 'Research' },
  { id: 'careers', label: 'Careers' },
  { id: 'student-life', label: 'Student life' },
  { id: 'people', label: 'Faculty' },
  { id: 'alumni', label: 'Alumni' },
  { id: 'faq', label: 'Questions' },
  { id: 'contact', label: 'Contact' },
]

/** Where the department's facts come from. Not a section a department fills in, so it shows only when the profile has a source reference. */
export const SOURCES_SECTION: SectionItem = { id: 'sources', label: 'Sources' }

export const PROGRAMME_SECTIONS: SectionItem[] = [
  { id: 'news', label: 'News and notices' },
  { id: 'overview', label: 'Overview' },
  { id: 'why', label: 'Why study it' },
  { id: 'outcomes', label: 'What you learn' },
  { id: 'curriculum', label: 'Curriculum' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'careers', label: 'Careers' },
  { id: 'alumni', label: 'Alumni' },
  { id: 'admission', label: 'Admission' },
  { id: 'faq', label: 'Questions' },
]

export const departmentNav = (hasSources: boolean): SectionItem[] =>
  hasSources ? [...DEPARTMENT_SECTIONS, SOURCES_SECTION] : [...DEPARTMENT_SECTIONS]
