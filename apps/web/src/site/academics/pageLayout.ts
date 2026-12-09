/* The order of the sections on a department page and on a programme page, chosen by the head or the coordinator (ADR-0041).

   Same rules as the home page (site/home/homeLayout.ts): an empty list is the standard page, a list is the whole page below the
   banner and the in-page menu, a built-in section not in it is hidden, and a section of the editor's own (text, picture, cards)
   can go anywhere. The banner at the top, the "articles by our staff" strip, the call to apply and the draft note stay fixed.
   Pure functions only. */
import { toBands, type CustomBand, type LayoutDoc, type PageBand } from '../home/homeLayout'

export type PageKind = 'department' | 'programme'

export const DEPARTMENT_BAND_IDS = [
  'news',
  'overview',
  'why',
  'programmes',
  'postgraduate',
  'labs',
  'research',
  'careers',
  'student-life',
  'people',
  'alumni',
  'faq',
  'contact',
  'sources',
] as const
export type DepartmentBandId = (typeof DEPARTMENT_BAND_IDS)[number]

export const PROGRAMME_BAND_IDS = [
  'news',
  'overview',
  'why',
  'outcomes',
  'curriculum',
  'tracks',
  'careers',
  'alumni',
  'admission',
  'faq',
] as const
export type ProgrammeBandId = (typeof PROGRAMME_BAND_IDS)[number]

/** Names in the CMS list (also the words in the in-page menu when a page has its own order). */
export const DEPARTMENT_BAND_LABELS: Record<DepartmentBandId, string> = {
  news: 'News, events and notices',
  overview: 'About the department',
  why: 'Why study here',
  programmes: 'Programmes',
  postgraduate: 'Postgraduate study',
  labs: 'Laboratories and studios',
  research: 'Research areas',
  careers: 'Careers',
  'student-life': 'Student life',
  people: 'Faculty',
  alumni: 'Alumni',
  faq: 'Questions',
  contact: 'Contact',
  sources: 'Sources',
}
export const PROGRAMME_BAND_LABELS: Record<ProgrammeBandId, string> = {
  news: 'News, events and notices',
  overview: 'About the programme',
  why: 'Why study it',
  outcomes: 'What you will learn',
  curriculum: 'Curriculum',
  tracks: 'Elective tracks',
  careers: 'Careers and further study',
  alumni: 'Alumni',
  admission: 'Eligibility and how to apply',
  faq: 'Questions',
}

/** Today's order, and which sections wear the tinted background today (so the standard page is drawn exactly as it always was). */
export const DEPARTMENT_DEFAULT_TINT: Record<DepartmentBandId, boolean> = {
  news: true,
  overview: false,
  why: true,
  programmes: false,
  postgraduate: true,
  labs: true,
  research: false,
  careers: true,
  'student-life': false,
  people: true,
  alumni: false,
  faq: false,
  contact: true,
  sources: false,
}
export const PROGRAMME_DEFAULT_TINT: Record<ProgrammeBandId, boolean> = {
  news: true,
  overview: false,
  why: true,
  outcomes: false,
  curriculum: true,
  tracks: false,
  careers: true,
  alumni: false,
  admission: true,
  faq: false,
}

export type PageLayout<B extends string> = PageBand<B>[]

export const toDepartmentLayout = (doc: object | null | undefined): PageLayout<DepartmentBandId> | null =>
  toBands(doc as LayoutDoc, DEPARTMENT_BAND_IDS)
export const toProgrammeLayout = (doc: object | null | undefined): PageLayout<ProgrammeBandId> | null =>
  toBands(doc as LayoutDoc, PROGRAMME_BAND_IDS)

/** True when the list is exactly today's page. */
export function isStandard<B extends string>(bands: readonly PageBand<B>[], ids: readonly B[]): boolean {
  return bands.length === ids.length && bands.every((b, i) => b.kind === 'builtIn' && b.band === ids[i])
}

/** The id a custom section has on the page (the in-page menu and the anchors use it). */
export const customId = (b: CustomBand): string => `custom-${b.id}`
export const customLabel = (b: CustomBand): string =>
  b.kind === 'picture' ? (b.heading ?? b.caption ?? 'Picture') : (b.heading ?? 'More')

/** Which built-in sections the page shows: all of them without a list, otherwise only the listed ones. */
export function shownIds<B extends string>(layout: readonly PageBand<B>[] | null, ids: readonly B[]): Set<B> {
  return new Set(layout ? layout.flatMap((b) => (b.kind === 'builtIn' ? [b.band] : [])) : ids)
}
