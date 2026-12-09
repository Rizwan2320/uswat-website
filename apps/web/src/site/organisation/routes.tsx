import type { Metadata } from 'next'
import { draftMode, headers } from 'next/headers'
import { notFound } from 'next/navigation'

import PageColours from '../PageColours'
import RichDepartmentPage from '../academics/RichDepartmentPage'
import RichDisciplinePage from '../academics/RichDisciplinePage'
import { departmentFeed } from '../academics/feed'
import { applyDepartmentContent, applyProgrammeContent } from '../academics/cmsContent'
import { programmeDisplayName } from '../academics/programmeName'
import { departmentPath, disciplinesOf, profileForDepartment, profileForDiscipline } from '../academics/profiles'
import RichAboutPage from '../about/RichAboutPage'
import RichMessagePage from '../about/RichMessagePage'
import { ABOUT_PATH, MESSAGE_PATH } from '../about/data'
import RichAdministrationPage from '../offices/RichAdministrationPage'
import { mergeOfficeProfile } from '../offices/cmsContent'
import RichOfficePage from '../offices/RichOfficePage'
import RichResearchPage from '../offices/RichResearchPage'
import { ADMINISTRATION_PATH, RESEARCH_PATH } from '../offices/landings'
import { profileForOffice, profileForPage } from '../offices/profiles'

import { DepartmentsIndex, ProgrammesIndex } from './Lists'
import { AcademicsPage, CampusPage } from './Landing'
import OfficePage from './Office'
import { DepartmentPage, ProgrammePage } from './Pages'
import { getCampus, getDepartment, getOffice, getProgramme, listDepartments, listProgrammes, peopleOfDepartment, programmesAtCampus, programmesOfDepartment } from './queries'
import { ACADEMICS_PATH, CAMPUSES_PATH, DEPARTMENTS_PATH, OFFICES_PATH, PROGRAMMES_PATH, rel, str, type Doc, type ProgrammeCard } from './shape'

/* The route files under (site)/(cms)/academics/{departments,programmes} are one-liners over these. */

type SlugParams = Promise<{ slug?: string }>
const decode = (slug: string) => {
  try {
    return decodeURIComponent(slug)
  } catch {
    return slug
  }
}
const preview = async () => ({ draftModeOn: (await draftMode()).isEnabled, headers: await headers() })

export async function DepartmentsListRoute() {
  return <DepartmentsIndex departments={await listDepartments()} />
}
export const departmentsListMetadata: Metadata = { title: 'Departments', alternates: { canonical: DEPARTMENTS_PATH } }

export async function ProgrammesListRoute() {
  return <ProgrammesIndex programmes={await listProgrammes()} />
}
export const programmesListMetadata: Metadata = { title: 'Programmes', alternates: { canonical: PROGRAMMES_PATH } }

/* A page with a profile in code (src/site/academics, offices, faculties) does not need a CMS record: when the database has none (production
   holds no content yet), it is drawn from the profile alone, and a record, once added, still overrides the fields it fills. */
const stub = (slug: string): Doc => ({ id: slug })

/** Record id to slug of a department's stored programmes, so the programmes a coordinator leads (chosen in the CMS) become page links. */
const slugsOf = (cards: ProgrammeCard[]) => new Map(cards.map((p) => [String(p.id), p.slug]))

export async function DepartmentRoute({ params }: { params: SlugParams }) {
  const slug = decode((await params).slug ?? '')
  const doc = await getDepartment(slug, await preview())
  const base = profileForDepartment(doc ? (str(doc.slug) ?? '') : slug)
  if (!doc && !base) notFound()
  if (base) {
    const [stored, feed] = await Promise.all([doc ? programmesOfDepartment(doc.id) : Promise.resolve([] as ProgrammeCard[]), departmentFeed(base.slug, { departmentId: doc?.id })])
    // Sections the head has filled in the CMS replace the code profile's (slices 3ar, 3br, 3bs).
    const profile = doc ? applyDepartmentContent(base, doc, slugsOf(stored)) : base
    const have = new Set(stored.map((p) => p.slug))
    const fromProfile: ProgrammeCard[] = disciplinesOf(profile.slug)
      .filter((d) => !have.has(d.slug))
      .map((d) => ({ id: d.slug, name: d.name ?? `BS ${d.shortName}`, slug: d.slug, level: d.level ?? 'BS', duration: d.duration ?? '4 years', campus: null, departmentId: profile.slug, departmentName: profile.shortName, sample: false }))
    return (
      <PageColours doc={doc}>
        <RichDepartmentPage doc={doc ?? stub(profile.slug)} profile={profile} programmes={[...stored, ...fromProfile]} feed={feed} />
      </PageColours>
    )
  }
  const [programmes, people] = await Promise.all([programmesOfDepartment(doc!.id), peopleOfDepartment(doc!.id)])
  return (
    <PageColours doc={doc}>
      <DepartmentPage doc={doc!} programmes={programmes} people={people} />
    </PageColours>
  )
}
export async function departmentMetadata({ params }: { params: SlugParams }): Promise<Metadata> {
  const slug = decode((await params).slug ?? '')
  const doc = await getDepartment(slug, await preview())
  const profile = profileForDepartment(slug)
  const title = (doc && str(doc.name)) ?? profile?.fullName ?? profile?.shortName
  return title
    ? { title, description: (doc && str(doc.summary)?.slice(0, 160)) ?? profile?.intro?.slice(0, 160), alternates: { canonical: `${DEPARTMENTS_PATH}/${encodeURIComponent(slug)}` } }
    : { title: 'Department' }
}

/** The coordinator of a programme: the department's CMS team when its record has one, else the code profile's (slice 3bs). */
async function coordinatorFor(departmentSlug: string, programmeSlug: string, opts: Awaited<ReturnType<typeof preview>>) {
  const base = profileForDepartment(departmentSlug)
  if (!base) return null
  const doc = await getDepartment(departmentSlug, opts)
  const team = doc ? applyDepartmentContent(base, doc, slugsOf(await programmesOfDepartment(doc.id))).team : base.team
  return team.find((m) => m.coordinates?.includes(programmeSlug)) ?? null
}

export async function ProgrammeRoute({ params }: { params: SlugParams }) {
  const slug = decode((await params).slug ?? '')
  const doc = await getProgramme(slug, await preview())
  const key = doc ? (str(doc.slug) ?? '') : slug
  const base = profileForDiscipline(key)
  const profile = base && doc ? applyProgrammeContent(base, doc) : base
  if (!doc && !profile) notFound()
  if (profile) {
    const [feed, coordinator] = await Promise.all([
      departmentFeed(profile.department, { departmentId: rel(doc?.department)?.id ?? (typeof doc?.department === 'number' ? doc.department : null), programmeId: doc?.id }),
      coordinatorFor(profile.department, profile.slug, await preview()),
    ])
    return (
      <PageColours doc={doc}>
        <RichDisciplinePage doc={doc ?? stub(profile.slug)} profile={profile} feed={feed} coordinator={coordinator} />
      </PageColours>
    )
  }
  return (
    <PageColours doc={doc}>
      <ProgrammePage doc={doc!} />
    </PageColours>
  )
}
export async function programmeMetadata({ params }: { params: SlugParams }): Promise<Metadata> {
  const slug = decode((await params).slug ?? '')
  const doc = await getProgramme(slug, await preview())
  const own = profileForDiscipline(slug)
  const stored = doc ? str(doc.name) : null
  const title = stored || own ? programmeDisplayName(stored, own) : undefined
  return title
    ? { title, description: (doc && str(doc.eligibility)?.slice(0, 160)) || own?.summary || undefined, alternates: { canonical: `${PROGRAMMES_PATH}/${encodeURIComponent(slug)}` } }
    : { title: 'Programme' }
}

export async function OfficeRoute({ params }: { params: SlugParams }) {
  const slug = decode((await params).slug ?? '')
  const doc = await getOffice(slug, await preview())
  const profile = profileForOffice(str(doc?.slug) ?? slug)
  // An office with a profile shows even when the CMS has no record for it yet (the profile carries the facts and their sources).
  if (!doc && profile) return <RichOfficePage doc={{ id: profile.slug, slug: profile.slug, name: profile.name }} profile={profile} feed={await departmentFeed(profile.slug)} />
  if (!doc) notFound()
  if (profile) {
    return (
      <PageColours doc={doc}>
        <RichOfficePage doc={doc} profile={mergeOfficeProfile(profile, doc)} feed={await departmentFeed(profile.slug)} />
      </PageColours>
    )
  }
  return (
    <PageColours doc={doc}>
      <OfficePage doc={doc} />
    </PageColours>
  )
}
export async function officeMetadata({ params }: { params: SlugParams }): Promise<Metadata> {
  const slug = decode((await params).slug ?? '')
  const doc = await getOffice(slug, await preview())
  const profile = profileForOffice(slug)
  return doc || profile
    ? { title: str(doc?.name) ?? profile?.name ?? 'Office', description: profile?.lead, alternates: { canonical: `${OFFICES_PATH}/${encodeURIComponent(slug)}` } }
    : { title: 'Office' }
}

/* /research and /administration: section landings (T2). Static routes, so they win over a Pages record with the same slug. */
export function ResearchRoute() {
  return <RichResearchPage />
}
export const researchMetadata: Metadata = {
  title: 'Research',
  description: 'Research offices, the journal and the digital library of the University of Swat.',
  alternates: { canonical: RESEARCH_PATH },
}
export function AdministrationRoute() {
  return <RichAdministrationPage />
}
export const administrationMetadata: Metadata = {
  title: 'Administration',
  description: 'Directorates, offices, boards and centres of the University of Swat.',
  alternates: { canonical: ADMINISTRATION_PATH },
}

export async function AcademicsRoute() {
  return <AcademicsPage departments={await listDepartments()} />
}
export const academicsMetadata: Metadata = { title: 'Academics', alternates: { canonical: ACADEMICS_PATH } }

export async function CampusRoute({ params }: { params: SlugParams }) {
  const doc = await getCampus(decode((await params).slug ?? ''), await preview())
  if (!doc) notFound()
  return <CampusPage doc={doc} programmes={await programmesAtCampus(doc.id)} />
}
export async function campusMetadata({ params }: { params: SlugParams }): Promise<Metadata> {
  const slug = decode((await params).slug ?? '')
  const doc = await getCampus(slug, await preview())
  return doc ? { title: str(doc.name) ?? 'Campus', alternates: { canonical: `${CAMPUSES_PATH}/${encodeURIComponent(slug)}` } } : { title: 'Campus' }
}

/* /about and /about/vice-chancellors-message: static routes, so they win over a Pages record with the same slug (the seeded Sample About page). */
export function AboutRoute() {
  return <RichAboutPage />
}
export const aboutMetadata: Metadata = {
  title: 'About the University',
  description: 'History, vision and mission of the University of Swat.',
  alternates: { canonical: ABOUT_PATH },
}
export function MessageRoute() {
  return <RichMessagePage />
}
export const messageMetadata: Metadata = {
  title: 'Vice Chancellor’s Message',
  description: 'A message from the Vice Chancellor of the University of Swat, Prof. Dr. Husnul Amin.',
  alternates: { canonical: MESSAGE_PATH },
}

/* Pages built from an office-style profile and served at their own static address (PAGE_PROFILES): the campuses, the Central Library,
   the Quality Enhancement Cell, the Academic Calendar and the other service pages. No CMS record is needed; the route files pass the slug. */
export async function PageProfileRoute({ slug }: { slug: string }) {
  const profile = profileForPage(slug)
  if (!profile) notFound()
  // A record with the same slug (an office record, a draft until it is published) lets the CMS change the page; without one the profile shows as it is.
  const doc = await getOffice(slug, await preview())
  return (
    <PageColours doc={doc}>
      <RichOfficePage doc={doc ?? { id: profile.slug }} profile={mergeOfficeProfile(profile, doc)} feed={await departmentFeed(profile.slug)} />
    </PageColours>
  )
}
export function pageProfileMetadata(slug: string): Metadata {
  const profile = profileForPage(slug)
  return profile
    ? { title: profile.name, description: profile.lead, alternates: { canonical: profile.path } }
    : { title: 'Page' }
}

/* /faculties/{slug}: a faculty landing built from a department profile with a `path` (src/site/academics/profiles/allied). A static route per faculty, so no CMS record is needed. */
export async function FacultyRoute({ slug }: { slug: string }) {
  const profile = profileForDepartment(slug)
  if (!profile?.path) notFound()
  // No CMS record is needed: the programme cards are built from the programme profiles of the faculty.
  const programmes: ProgrammeCard[] = disciplinesOf(profile.slug).map((d) => ({
    id: d.slug,
    name: d.name ?? `BS ${d.shortName}`,
    slug: d.slug,
    level: d.level ?? 'BS',
    duration: d.duration ?? '4 years',
    campus: null,
    departmentId: profile.slug,
    departmentName: profile.shortName,
    sample: false,
  }))
  return <RichDepartmentPage doc={{ id: profile.slug }} profile={profile} programmes={programmes} feed={await departmentFeed(profile.slug)} />
}
export function facultyMetadata(slug: string): Metadata {
  const profile = profileForDepartment(slug)
  return profile?.path
    ? { title: profile.fullName ?? profile.shortName, description: profile.intro, alternates: { canonical: departmentPath(profile) } }
    : { title: 'Faculty' }
}
