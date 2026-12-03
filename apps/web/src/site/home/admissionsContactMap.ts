import { DEFAULT_GREETING, normalizeWhatsAppNumber, whatsappHref, type AdmissionsContactData } from '../../governance/admissionsContact'

/** The published `admissions-contact` global as the site reads it. */
export type AdmissionsContactDoc = AdmissionsContactData

/** What the button draws. Absent means no button. */
export type AdmissionsContactView = {
  /** The WhatsApp link with the number and a first message ready to send. */
  href: string
  /** The editor's "when we reply" line, if any. Shown as the hint under the label. */
  hours?: string
}

/**
 * The button, or null. Nothing is drawn without a usable number AND a stated source: a number that was never confirmed is
 * not put on the university's pages even if someone saved it. An empty first message falls back to the standard one.
 */
export function toAdmissionsContact(doc: AdmissionsContactDoc | null | undefined): AdmissionsContactView | null {
  if (!doc) return null
  const digits = normalizeWhatsAppNumber(doc.whatsappNumber)
  if (!digits) return null
  if (typeof doc.source !== 'string' || doc.source.trim() === '') return null
  const greeting = typeof doc.greeting === 'string' && doc.greeting.trim() !== '' ? doc.greeting : DEFAULT_GREETING
  const hours = typeof doc.hours === 'string' && doc.hours.trim() !== '' ? doc.hours.trim() : undefined
  return { href: whatsappHref(digits, greeting), ...(hours ? { hours } : {}) }
}
