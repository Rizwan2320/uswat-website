/**
 * What an office record holds of its code profile (slices 3bi and 3bk): the record's own fields (text, hours, phones,
 * e-mails) and the `pageContent` group (every section of the rich page). Text only, as the profile writes it:
 * nothing is added.
 */
import type { OfficeProfile } from '../site/offices/types'

const lexicalParagraphs = (paragraphs: string[]) => ({
  root: {
    type: 'root',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr',
    children: paragraphs.map((text) => ({
      type: 'paragraph',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      textFormat: 0,
      children: [{ type: 'text', detail: 0, format: 0, mode: 'normal', style: '', text, version: 1 }],
    })),
  },
})

/** Only the fields the profile has something for: the record's own fields, and the `pageContent` group. */
export function officePageContent(p: OfficeProfile): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const about = (p.about ?? []).map((t) => t.trim()).filter(Boolean)
  if (about.length) out.text = lexicalParagraphs(about)
  if (p.hours?.trim()) out.hours = p.hours.trim()
  if (p.phones?.length) out.phones = p.phones.map(({ number }) => ({ number }))
  if (p.emails?.length) out.emails = p.emails.map((email) => ({ email }))
  const group = officeSections(p)
  if (Object.keys(group).length) out.pageContent = group
  return out
}

/** The sections of the page, in the shape of `offices.pageContent` (src/collections/officePageContent.ts). */
export function officeSections(p: OfficeProfile): Record<string, unknown> {
  const g: Record<string, unknown> = {}
  const about = (p.about ?? []).map((t) => t.trim()).filter(Boolean)
  if (p.lead?.trim()) g.lead = p.lead.trim()
  if (about.length) g.about = about.map((text) => ({ text }))
  if (p.stats?.length) g.stats = p.stats.map((s) => ({ value: String(s.value), label: s.label }))
  if (p.servicesTitle?.trim()) g.servicesTitle = p.servicesTitle.trim()
  if (p.services?.length) g.services = p.services.map(({ icon, title, text }) => ({ icon, title, text }))
  if (p.statements?.length) g.statements = p.statements.map((s) => ({ title: s.title, body: s.paragraphs.join('\n\n') }))
  if (p.itemLists?.length)
    g.itemLists = p.itemLists.map((l) => ({
      title: l.title,
      items: l.items.map((text) => ({ text })),
      ...(l.note ? { note: l.note } : {}),
      ...(l.short ? { short: l.short } : {}),
      ...(l.href ? { href: l.href } : {}),
    }))
  if (p.milestonesTitle?.trim()) g.milestonesTitle = p.milestonesTitle.trim()
  if (p.milestones?.length) g.milestones = p.milestones.map(({ date, title }) => ({ date, title }))
  if (p.links?.length) g.links = p.links.map(({ label, href }) => ({ label, href }))
  if (p.address?.trim()) g.address = p.address.trim()
  if (p.people?.length) g.people = p.people.map(({ name, title }) => ({ name, title }))
  return g
}
