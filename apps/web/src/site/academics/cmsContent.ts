/* Lets the CMS drive the rich department and programme pages (slice 3ar).
   A section the CMS has filled replaces the code profile's version of that section; an empty section falls back to the
   profile. So a page nobody has edited looks exactly as before, and a head or coordinator who fills a section changes it.
   Pure: no CMS access, so unit tests can use it. The fields are `departments.pageContent` and `programmes.pageContent`
   (src/collections/academics/pageFields.ts). */

import { safeHref } from '../../utilities/safeHref'
import { paragraphs as splitParagraphs, pictureOf, str, type Doc } from '../organisation/shape'

import type { OfficePhone } from '../offices/types'

import type { AlumniCard, AlumniKind } from './alumni'

import type {
  Art,
  DepartmentProfile,
  DisciplineProfile,
  Faq,
  IconName,
  IconTitled,
  Lab,
  ResearchArea,
  Semester,
  StatItem,
  TeamMember,
  Year,
} from './types'

/** Keep equal to `IconName` and to ACADEMIC_ICONS in the collection (a unit test pins both). */
export const KNOWN_ICONS: readonly IconName[] = [
  'code',
  'layers',
  'network',
  'chart',
  'brain',
  'flask',
  'book',
  'briefcase',
  'users',
  'trophy',
  'spark',
  'shield',
  'cloud',
  'phone',
  'search',
  'rocket',
  'globe',
  'cap',
  'gear',
  'database',
]

type Row = Record<string, unknown>
const isRow = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : [])
const group = (doc: Doc): Row => (isRow(doc.pageContent) ? doc.pageContent : {})
const words = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => str(x)).filter((x): x is string => x !== null) : []

export { pictureOf }

const icon = (v: unknown, fallback: IconName): IconName =>
  KNOWN_ICONS.includes(v as IconName) ? (v as IconName) : fallback

function iconTitled(v: unknown): IconTitled[] {
  return rows(v).flatMap((r) => {
    const title = str(r.title)
    const text = str(r.text)
    return title && text ? [{ icon: icon(r.icon, 'spark'), title, text }] : []
  })
}

function faqOf(v: unknown): Faq[] {
  return rows(v).flatMap((r) => {
    const q = str(r.question)
    const a = str(r.answer)
    return q && a ? [{ q, a }] : []
  })
}

const paragraphList = (v: unknown): string[] => rows(v).flatMap((r) => splitParagraphs(r.text))

const ALUMNI_KINDS: readonly AlumniKind[] = ['Thesis', 'Final-year project', 'Research paper']

/**
 * The alumni a head or coordinator wrote (slice 3at). A card needs a name, a year, a kind and a headline;
 * a row without them is left out. The link is used only when it is safe, and a photograph only when it has
 * an address and alt text (otherwise the card shows initials).
 */
export function alumniCardsOf(v: unknown): AlumniCard[] {
  return rows(v).flatMap((r, i) => {
    const name = str(r.name)
    const headline = str(r.headline)
    const kind = ALUMNI_KINDS.find((k) => k === r.kind)
    const classOf = typeof r.classOf === 'number' ? r.classOf : Number(r.classOf)
    if (
      !name ||
      !headline ||
      !kind ||
      !Number.isInteger(classOf) ||
      classOf < 1990 ||
      classOf > 2100
    )
      return []
    const pic = pictureOf(r.photo)
    const href = safeHref(str(r.workUrl))
    return [
      {
        key: `cms-${str(r.id) ?? i}`,
        name,
        classOf,
        kind,
        headline,
        summary: str(r.summary),
        photo: pic && pic.alt ? { src: pic.src, alt: pic.alt } : null,
        href,
        external: href !== null && !href.startsWith('/'),
        sample: false,
      },
    ]
  })
}

/** `{ alumniCards }` when the CMS has alumni rows, else nothing, so a page nobody edited is unchanged. */
const alumniOf = (pc: Row, profile: { alumniCards?: AlumniCard[] }) => {
  const cards = alumniCardsOf(pc.alumni)
  return cards.length > 0
    ? { alumniCards: cards }
    : profile.alumniCards
      ? { alumniCards: profile.alumniCards }
      : {}
}

/** The statistics bar rows the head wrote (slice 3br). A cell needs a figure and a label; at most five are used. */
export function statsOf(v: unknown): StatItem[] {
  return rows(v)
    .flatMap((r) => {
      const value = str(r.value)
      const label = str(r.label)
      return value && label ? [{ icon: icon(r.icon, 'spark'), value, label }] : []
    })
    .slice(0, 5)
}

/**
 * The figures a department page counts for itself when its head has not written any: programmes, the duration, laboratories and
 * research areas. The page and the seed both use this, so what the head starts from is what was on screen.
 */
export const defaultDepartmentStats = (profile: DepartmentProfile, programmeCount: number): StatItem[] => [
  { icon: 'cap', value: String(programmeCount), label: 'degree programmes' },
  { icon: 'book', value: profile.durationText ?? '4 years', label: profile.durationNote ?? 'eight semesters each' },
  { icon: 'flask', value: String(profile.labs.length), label: 'laboratories' },
  { icon: 'search', value: String(profile.research.length), label: 'research areas' },
]

/** The same for a programme page: years, semesters, courses in the plan and tracks. */
export const defaultProgrammeStats = (profile: DisciplineProfile): StatItem[] => {
  const courses = profile.years.reduce((n, y) => n + y.semesters.reduce((m, s) => m + s.courses.length, 0), 0)
  return [
    { icon: 'cap', value: String(profile.years.length), label: 'years' },
    { icon: 'book', value: String(profile.years.length * 2), label: 'semesters' },
    { icon: 'layers', value: String(courses), label: 'courses in the plan' },
    { icon: 'spark', value: String(profile.tracks.length), label: 'elective tracks' },
  ]
}

/** `{ stats }` when the CMS has rows, else nothing, so a page nobody edited keeps its own figures. */
const statsPart = (pc: Row) => {
  const stats = statsOf(pc.stats)
  return stats.length > 0 ? { stats } : {}
}

/**
 * The head of department's card (slice 3br). Each part the CMS holds replaces the same part of the head in the profile's team;
 * a part left empty keeps the profile's. With no head in the profile, the CMS card makes one when it has at least a name.
 * The About card and the Faculty "Head of Department" card both read this one team entry.
 */
export function headOf(team: TeamMember[], v: unknown): TeamMember[] {
  const hc = isRow(v) ? v : {}
  const name = str(hc.name)
  const roleLabel = str(hc.roleLabel)
  const title = str(hc.title)
  const photo = pictureOf(hc.photo)?.src ?? null
  const quals = rows(hc.qualifications).flatMap((r) => str(r.text) ?? [])
  if (!name && !roleLabel && !title && !photo && quals.length === 0) return team
  const at = team.findIndex((m) => m.role === 'head')
  const current = at >= 0 ? team[at] : undefined
  if (!current && !name) return team
  const merged: TeamMember = {
    id: current?.id ?? 'head',
    role: 'head',
    name: name ?? current!.name,
    title: title ?? current?.title ?? '',
    ...(roleLabel ?? current?.roleLabel ? { roleLabel: (roleLabel ?? current?.roleLabel)! } : {}),
    ...(current?.coordinates ? { coordinates: current.coordinates } : {}),
    ...(quals.length > 0 ? { qualifications: quals } : current?.qualifications ? { qualifications: current.qualifications } : {}),
    ...(photo ? { photo } : current?.photo ? { photo: current.photo } : {}),
  }
  return at >= 0 ? team.map((m, i) => (i === at ? merged : m)) : [merged, ...team]
}

const idOf = (v: unknown): string | null =>
  typeof v === 'number' || typeof v === 'string' ? String(v) : isRow(v) ? idOf(v.id) : null
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * The coordinators and faculty members a head wrote (slice 3bs). When there are rows they replace the profile's coordinators and
 * members; the head stays. A row needs a name. A person already in the profile (same name) keeps the profile's id and portrait
 * until the row has a portrait of its own, so seeding the list into the CMS does not lose the photographs that are files in
 * `public/`. A programme a coordinator leads is a record id, turned into the programme's slug with `slugs` (id to slug).
 */
export function teamOf(
  team: TeamMember[],
  v: unknown,
  slugs: ReadonlyMap<string, string> = new Map(),
): TeamMember[] {
  const people = rows(v).flatMap((r, i): TeamMember[] => {
    const name = str(r.name)
    if (!name) return []
    const role: TeamMember['role'] = r.role === 'coordinator' ? 'coordinator' : 'member'
    const known = team.find((m) => m.role !== 'head' && sameName(m.name, name))
    const roleLabel = str(r.roleLabel)
    const quals = words(r.qualifications)
    const photo = pictureOf(r.photo)?.src ?? known?.photo
    const coordinates =
      role === 'coordinator'
        ? (Array.isArray(r.coordinates) ? r.coordinates : []).flatMap((c) => {
            const id = idOf(c)
            const slug = (isRow(c) ? str(c.slug) : null) ?? (id ? slugs.get(id) : undefined)
            return slug ? [slug] : []
          })
        : []
    return [
      {
        id: known?.id ?? `cms-${str(r.id) ?? i}`,
        name,
        title: str(r.title) ?? '',
        role,
        ...(roleLabel ? { roleLabel } : {}),
        ...(coordinates.length ? { coordinates } : {}),
        ...(quals.length ? { qualifications: quals } : {}),
        ...(photo ? { photo } : {}),
      },
    ]
  })
  if (people.length === 0) return team
  return [...team.filter((m) => m.role === 'head'), ...people]
}

/** The CMS list when it has rows, else the profile's. */
const pick = <T>(fromCms: T[], fromProfile: T[]): T[] =>
  fromCms.length > 0 ? fromCms : fromProfile

/** `{ cmsHero }` when the record has a usable main picture, else nothing, so a page nobody edited is unchanged. */
const cmsHeroOf = (pc: Row) => {
  const art = pictureOf(pc.heroImage)
  return art ? { cmsHero: art } : {}
}

export function applyDepartmentContent(
  profile: DepartmentProfile,
  doc: Doc,
  /** Record id to slug of the department's programmes, to read the programmes a coordinator leads. */
  programmeSlugs?: ReadonlyMap<string, string>,
): DepartmentProfile {
  const pc = group(doc)
  const labs: Lab[] = rows(pc.labs).flatMap((r, i) => {
    const title = str(r.title)
    const text = str(r.text)
    if (!title || !text) return []
    const art: Art =
      pictureOf(r.image) ?? profile.labs[i]?.art ?? profile.labs[0]?.art ?? profile.hero
    return [{ title, text, art, tools: words(r.tools) }]
  })
  const research: ResearchArea[] = rows(pc.researchAreas).flatMap((r) => {
    const title = str(r.title)
    const text = str(r.text)
    return title && text ? [{ icon: icon(r.icon, 'search'), title, text, tags: words(r.tags) }] : []
  })
  return {
    ...profile,
    shortName: str(pc.shortName) ?? profile.shortName,
    tagline: str(pc.tagline) ?? profile.tagline,
    intro: str(pc.intro) ?? profile.intro,
    hero: pictureOf(pc.heroImage) ?? profile.hero,
    ...cmsHeroOf(pc),
    campusPhoto: pictureOf(pc.campusPhoto) ?? profile.campusPhoto,
    about: pick(paragraphList(pc.about), profile.about),
    highlights: pick(iconTitled(pc.highlights), profile.highlights),
    labs: pick(labs, profile.labs),
    research: pick(research, profile.research),
    careers: pick(iconTitled(pc.careers), profile.careers),
    studentLife: pick(iconTitled(pc.studentLife), profile.studentLife),
    ...alumniOf(pc, profile),
    faq: pick(faqOf(pc.faq), profile.faq),
    team: teamOf(headOf(profile.team, pc.headCard), pc.team, programmeSlugs),
    ...statsPart(pc),
  }
}

function yearsOf(v: unknown): Year[] {
  const byYear = new Map<number, [Semester | null, Semester | null]>()
  for (const r of rows(v)) {
    const n = typeof r.year === 'number' ? r.year : Number(r.year)
    const term = str(r.term)
    if (!Number.isInteger(n) || n < 1 || n > 6 || (term !== '1' && term !== '2')) continue
    const slot = term === '1' ? 0 : 1
    const pair = byYear.get(n) ?? [null, null]
    pair[slot] = { name: `Semester ${2 * n - (slot === 0 ? 1 : 0)}`, courses: words(r.courses) }
    byYear.set(n, pair)
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => a - b)
    .map(([n, [first, second]]) => ({
      year: n,
      semesters: [
        first ?? { name: `Semester ${2 * n - 1}`, courses: [] },
        second ?? { name: `Semester ${2 * n}`, courses: [] },
      ] as [Semester, Semester],
    }))
}

export function applyProgrammeContent(profile: DisciplineProfile, doc: Doc): DisciplineProfile {
  const pc = group(doc)
  const skills = rows(pc.skills).flatMap((r) => {
    const g = str(r.group)
    const items = words(r.items)
    return g && items.length > 0 ? [{ group: g, items }] : []
  })
  return {
    ...profile,
    shortName: str(pc.shortName) ?? profile.shortName,
    tagline: str(pc.tagline) ?? profile.tagline,
    summary: str(pc.summary) ?? profile.summary,
    hero: pictureOf(pc.heroImage) ?? profile.hero,
    ...cmsHeroOf(pc),
    tile: pictureOf(pc.tileImage) ?? profile.tile,
    figure: pictureOf(pc.figureImage) ?? profile.figure,
    about: pick(paragraphList(pc.about), profile.about),
    outcomes: pick(
      rows(pc.outcomes).flatMap((r) => str(r.text) ?? []),
      profile.outcomes,
    ),
    whyStudy: pick(iconTitled(pc.whyStudy), profile.whyStudy),
    tracks: pick(iconTitled(pc.tracks), profile.tracks),
    skills: pick(skills, profile.skills),
    years: pick(yearsOf(pc.curriculum), profile.years),
    careers: pick(iconTitled(pc.careers), profile.careers),
    ...alumniOf(pc, profile),
    faq: pick(faqOf(pc.faq), profile.faq),
    ...statsPart(pc),
  }
}

/** The seed's stand-in addresses end in `.invalid`, a reserved domain that never exists; they are not published as a contact. */
const PLACEHOLDER_HOST = /\.invalid$/i
const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/

/**
 * The contact details of a department. The CMS record's `emails` (a list of addresses) and `phones` (a list of numbers, once the
 * collection has the field) replace the profile's sourced ones, field by field; an empty CMS list falls back to the profile. So a
 * department fills its numbers in the dashboard and no number needs to be written in code. A malformed address, or a placeholder one on a `.invalid` domain, is not shown.
 */
export function contactOf(
  doc: Doc,
  profile?: { phones?: OfficePhone[]; emails?: string[] } | null,
): { phones: OfficePhone[]; emails: string[] } {
  const emails = rows(doc.emails)
    .map((r) => str(r.email))
    .filter((e): e is string => e !== null && EMAIL.test(e) && !PLACEHOLDER_HOST.test(e))
  const phones = rows(doc.phones)
    .map((r) => {
      const number = str(r.number)
      const label = str(r.label)
      return number ? ({ number, ...(label ? { label } : {}) } as OfficePhone) : null
    })
    .filter((p): p is OfficePhone => p !== null)
  return {
    phones: phones.length ? phones : (profile?.phones ?? []),
    emails: emails.length ? emails : (profile?.emails ?? []),
  }
}
