/* What the Scholarships page shows. Nothing is typed twice: scheme names, forms and staff are read from the Financial Aid
   and Downloads profiles, which carry their own sources and dates (rule 3). The page itself states what the university has not
   published (amounts, eligibility, deadlines), so none of that is made up here. */
import { downloads } from '../offices/profiles/downloads'
import { financialAid } from '../offices/profiles/financial-aid'
import { nav } from '../content/nav'

export type SchemeKind = 'Scholarship' | 'Loan' | 'Fee reimbursement'
export type Scheme = { id: string; name: string; kind: SchemeKind | null }
export type Notice = { label: string; href: string }

/** A label only when the scheme's own name says so; we do not classify the others. */
export function kindOf(name: string): SchemeKind | null {
  if (/scholarship/i.test(name)) return 'Scholarship'
  if (/loan/i.test(name)) return 'Loan'
  if (/reimbursement/i.test(name)) return 'Fee reimbursement'
  return null
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const listNamed = (profile: { itemLists?: { title: string; items: string[]; note?: string }[] }, start: string) =>
  profile.itemLists?.find((l) => l.title.startsWith(start))

export const SCHEMES: Scheme[] = (listNamed(financialAid, 'Scholarship categories')?.items ?? []).map((name) => ({ id: slug(name), name, kind: kindOf(name) }))

/** The office page's own rule, as it words it (kept next to the list in the profile). */
export const OFFICE_RULE = listNamed(financialAid, 'Scholarship categories')?.note ?? ''

/** Forms whose title names a scholarship or a stipend, exactly as the university titles them. */
export const FORMS: string[] = (listNamed(downloads, 'Forms, slips')?.items ?? []).filter((t) => /scholarship|stipend|ehsaas|bait/i.test(t))

/** Notices that are current on the university's own site: the same links the Admissions menu holds. */
const admissionsMenu = nav.find((n) => n.label === 'Admissions')?.children ?? []
export const NOTICES: Notice[] = ['KPEF Scholarship Scheme 2025-26', 'Student Loan Schemes'].flatMap((label) => {
  const e = admissionsMenu.find((c) => c.label === label)
  return e ? [{ label: e.label, href: e.href }] : []
})

export const OFFICE = {
  name: financialAid.name,
  page: financialAid.officialPage,
  onSite: `/administration/${financialAid.slug}`,
  people: financialAid.people.map(({ name, title }) => ({ name, title })),
  verifiedAt: financialAid.verifiedAt,
  sources: financialAid.sources,
}
