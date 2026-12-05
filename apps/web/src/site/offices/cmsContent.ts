/* Lets the CMS drive the rich office, directorate and service pages (slice 3bk).
   A section the CMS has filled replaces the code profile's version of that section; an empty section falls back to the
   profile, so a page nobody has edited looks exactly as before. Pure: no CMS access, so unit tests can use it.
   The fields are `offices.pageContent` (src/collections/officePageContent.ts) and the record's own hours, phones and e-mails. */

import { safeHref } from '../../utilities/safeHref'
import { KNOWN_ICONS } from '../academics/cmsContent'
import type { IconName, IconTitled } from '../academics/types'
import { paragraphs as splitParagraphs, str, type Doc } from '../organisation/shape'

import type { Milestone, OfficePerson, OfficePhone, OfficeProfile } from './types'

type Row = Record<string, unknown>
const isRow = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter(isRow) : [])
const group = (doc: Doc): Row => (isRow(doc.pageContent) ? doc.pageContent : {})
const icon = (v: unknown): IconName => (KNOWN_ICONS.includes(v as IconName) ? (v as IconName) : 'spark')
/** `undefined` when the CMS has nothing for the section, so the profile's version stays. */
const some = <T,>(list: T[]): T[] | undefined => (list.length ? list : undefined)

/** The profile with every section the CMS record has filled in. */
export function mergeOfficeProfile(profile: OfficeProfile, doc: Doc | null | undefined): OfficeProfile {
  if (!doc) return profile
  const g = group(doc)

  const about = some(rows(g.about).flatMap((r) => str(r.text) ?? []))
  const stats = some(
    rows(g.stats).flatMap((r) => {
      const value = str(r.value)
      const label = str(r.label)
      return value && label ? [{ value, label }] : []
    }),
  )
  const services = some(
    rows(g.services).flatMap((r): IconTitled[] => {
      const title = str(r.title)
      const text = str(r.text)
      return title && text ? [{ icon: icon(r.icon), title, text }] : []
    }),
  )
  const statements = some(
    rows(g.statements).flatMap((r) => {
      const title = str(r.title)
      const body = splitParagraphs(r.body)
      return title && body.length ? [{ title, paragraphs: body }] : []
    }),
  )
  const itemLists = some(
    rows(g.itemLists).flatMap((r) => {
      const title = str(r.title)
      const items = rows(r.items).flatMap((i) => str(i.text) ?? [])
      if (!title || !items.length) return []
      const href = safeHref(str(r.href))
      return [{ title, items, ...(str(r.note) ? { note: str(r.note)! } : {}), ...(str(r.short) ? { short: str(r.short)! } : {}), ...(href ? { href } : {}) }]
    }),
  )
  const milestones = some(
    rows(g.milestones).flatMap((r): Milestone[] => {
      const date = str(r.date)
      const title = str(r.title)
      return date && /^\d{4}-\d{2}-\d{2}$/.test(date) && title ? [{ date, title }] : []
    }),
  )
  const links = some(
    rows(g.links).flatMap((r) => {
      const label = str(r.label)
      const href = safeHref(str(r.href))
      return label && href ? [{ label, href }] : []
    }),
  )
  const people = some(
    rows(g.people).flatMap((r, i): OfficePerson[] => {
      const name = str(r.name)
      const title = str(r.title)
      return name && title ? [{ id: `cms-${i}`, name, title }] : []
    }),
  )
  const phones = some(rows(doc.phones).flatMap((r): OfficePhone[] => (str(r.number) ? [{ number: str(r.number)! }] : [])))
  const emails = some(rows(doc.emails).flatMap((r) => str(r.email) ?? []))

  return {
    ...profile,
    name: str(doc.name) ?? profile.name,
    lead: str(g.lead) ?? profile.lead,
    ...(about ? { about } : {}),
    ...(stats ? { stats } : {}),
    ...(services ? { services } : {}),
    ...(str(g.servicesTitle) ? { servicesTitle: str(g.servicesTitle)! } : {}),
    ...(statements ? { statements } : {}),
    ...(itemLists ? { itemLists } : {}),
    ...(milestones ? { milestones } : {}),
    ...(str(g.milestonesTitle) ? { milestonesTitle: str(g.milestonesTitle)! } : {}),
    ...(links ? { links } : {}),
    ...(people ? { people } : {}),
    ...(str(g.address) ? { address: str(g.address)! } : {}),
    ...(str(doc.hours) ? { hours: str(doc.hours)! } : {}),
    ...(phones ? { phones } : {}),
    ...(emails ? { emails } : {}),
  }
}
