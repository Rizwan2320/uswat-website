/**
 * The inverse of src/site/academics/cmsContent.ts (slice 3ar): the CMS `pageContent` a department or
 * programme record would hold so that its public page looks the same as the code profile's. Used to
 * start a head or coordinator from what is live instead of from an empty form. Text only: pictures in
 * a profile are files in `public/`, not Media uploads, so they are left out and the profile's stay.
 */
import { defaultDepartmentStats, defaultProgrammeStats } from '../../site/academics/cmsContent'
import { disciplinesOf } from '../../site/academics/profiles'
import type {
  DepartmentProfile,
  DisciplineProfile,
  IconTitled,
} from '../../site/academics/types'

const iconRows = (list: IconTitled[]) =>
  list.map(({ icon, title, text }) => ({ icon, title, text }))

const statRows = (list: { icon: string; value: string; label: string }[]) =>
  list.map(({ icon, value, label }) => ({ icon, value, label }))

/** The head's card as the profile holds it. The portrait is a file in `public/`, not a Media upload, so it is left out and the profile's stays. */
function headCardContent(p: DepartmentProfile) {
  const head = p.team.find((m) => m.role === 'head')
  return {
    name: head?.name ?? '',
    roleLabel: head?.roleLabel ?? '',
    title: head?.title ?? '',
    qualifications: (head?.qualifications ?? []).map((text) => ({ text })),
  }
}

/** The coordinators and faculty members as CMS rows. `programmeIds` turns a programme slug into the record id the field stores. */
function teamContent(p: DepartmentProfile, programmeIds: ReadonlyMap<string, string | number>) {
  return p.team
    .filter((m) => m.role !== 'head')
    .map((m) => ({
      role: m.role,
      name: m.name,
      roleLabel: m.roleLabel ?? '',
      title: m.title,
      qualifications: m.qualifications ?? [],
      coordinates: (m.coordinates ?? []).flatMap((slug) => {
        const id = programmeIds.get(slug)
        return id === undefined ? [] : [id]
      }),
    }))
}

export function departmentPageContent(
  p: DepartmentProfile,
  /** Record ids of the department's programmes by slug, so a coordinator's programmes can be written; without it they are left out. */
  programmeIds: ReadonlyMap<string, string | number> = new Map(),
) {
  return {
    team: teamContent(p, programmeIds),
    stats: statRows(defaultDepartmentStats(p, disciplinesOf(p.slug).length)),
    headCard: headCardContent(p),
    shortName: p.shortName,
    tagline: p.tagline,
    intro: p.intro,
    about: p.about.map((text) => ({ text })),
    highlights: iconRows(p.highlights),
    labs: p.labs.map(({ title, text, tools }) => ({ title, text, tools })),
    researchAreas: p.research.map(({ icon, title, text, tags }) => ({ icon, title, text, tags })),
    careers: iconRows(p.careers),
    studentLife: iconRows(p.studentLife),
    faq: p.faq.map(({ q, a }) => ({ question: q, answer: a })),
  }
}

export function programmePageContent(p: DisciplineProfile) {
  return {
    stats: statRows(defaultProgrammeStats(p)),
    shortName: p.shortName,
    tagline: p.tagline,
    summary: p.summary,
    about: p.about.map((text) => ({ text })),
    outcomes: p.outcomes.map((text) => ({ text })),
    whyStudy: iconRows(p.whyStudy),
    tracks: iconRows(p.tracks),
    skills: p.skills.map(({ group, items }) => ({ group, items })),
    curriculum: p.years.flatMap((y) =>
      y.semesters.map((s, i) => ({
        year: y.year,
        term: i === 0 ? ('1' as const) : ('2' as const),
        courses: s.courses,
      })),
    ),
    careers: iconRows(p.careers),
    faq: p.faq.map(({ q, a }) => ({ question: q, answer: a })),
  }
}
