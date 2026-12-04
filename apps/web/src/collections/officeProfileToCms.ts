/**
 * What an office record can hold of its code profile (slice 3bi). The office record has only four content fields:
 * the text, the hours, the phone numbers and the e-mail addresses. The rest of a profile (services, statements,
 * people, milestones) has no field in the CMS yet, so it is not copied and the public page keeps showing it from code.
 * Text only, as the profile writes it: nothing is added.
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

/** Only the fields the profile has something for. */
export function officePageContent(p: OfficeProfile): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const about = (p.about ?? []).map((t) => t.trim()).filter(Boolean)
  if (about.length) out.text = lexicalParagraphs(about)
  if (p.hours?.trim()) out.hours = p.hours.trim()
  if (p.phones?.length) out.phones = p.phones.map(({ number }) => ({ number }))
  if (p.emails?.length) out.emails = p.emails.map((email) => ({ email }))
  return out
}
