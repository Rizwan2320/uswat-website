/**
 * The "Ask admissions" WhatsApp button (owner request 2026-12-01, item 8 of 9; docs/briefs/whatsapp-admissions.md).
 * The repo holds no WhatsApp number, and a made-up one would put a stranger's phone on the university's button, so the
 * button draws nothing until Admissions publishes a number in Admin, Admissions contact. Pure module: the admin's save
 * hook and the site share these rules, and they are unit-tested without a database.
 * Who may publish is the same as for the emergency banner and the campus status (`mayPublishHome`).
 */

export const CONTACT_LIMITS = { greeting: 200, hours: 120, source: 300 } as const

/** The first message the visitor sees in WhatsApp, which they can change before sending. */
export const DEFAULT_GREETING = 'Assalam o Alaikum, I have a question about admissions at the University of Swat.'

export type AdmissionsContactData = {
  whatsappNumber?: string | null
  greeting?: string | null
  hours?: string | null
  /** Where the number was confirmed (a letter, a page, a person and a date). Required to publish a number: no unsourced contact details. */
  source?: string | null
  verifiedAt?: string | null
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/**
 * The number as digits with its country code, the form WhatsApp's links need, or null when it cannot be used.
 * Accepts "+92 300 1234567", "0092 300 1234567", "923001234567" and a Pakistani mobile written locally, "0300-1234567".
 * A landline-looking local number (0946-…) is refused: it would be read as a mobile and dial a wrong number.
 */
export function normalizeWhatsAppNumber(raw: string | null | undefined): string | null {
  if (!filled(raw)) return null
  let s = raw.trim()
  if (!/^[+\d\s().-]+$/.test(s)) return null
  const plus = s.startsWith('+')
  s = s.replace(/[^\d]/g, '')
  let digits: string
  if (plus) digits = s
  else if (s.startsWith('00')) digits = s.slice(2)
  else if (/^03\d{9}$/.test(s)) digits = `92${s.slice(1)}`
  else if (s.startsWith('0')) return null
  else digits = s
  if (!/^[1-9]\d{9,14}$/.test(digits)) return null
  // A Pakistani number is 92 plus exactly ten digits; a shorter or longer one is a typo that would reach a stranger.
  if (digits.startsWith('92') && digits.length !== 12) return null
  return digits
}

/** The link the button opens: WhatsApp with the university's number and a first message ready to send. */
export const whatsappHref = (digits: string, greeting?: string | null): string =>
  `https://wa.me/${digits}${filled(greeting) ? `?text=${encodeURIComponent(greeting.trim())}` : ''}`

export interface ContactProblem {
  code: 'CONTACT_NUMBER_INVALID' | 'CONTACT_SOURCE_MISSING' | 'CONTACT_DATE_INVALID' | 'CONTACT_DATE_FUTURE'
  message: string
}

/**
 * Why a contact cannot be published yet. An empty number publishes with anything in it: that is how the button is taken down.
 * `now` is a parameter so the rule is testable.
 */
export function contactPublishProblems(data: AdmissionsContactData | null | undefined, now: Date): ContactProblem[] {
  if (!data || !filled(data.whatsappNumber)) return []
  const out: ContactProblem[] = []
  if (normalizeWhatsAppNumber(data.whatsappNumber) === null)
    out.push({
      code: 'CONTACT_NUMBER_INVALID',
      message: 'The WhatsApp number is not usable. Write it with its country code, for example +92 300 1234567, or as a local mobile number, 0300 1234567.',
    })
  if (!filled(data.source))
    out.push({ code: 'CONTACT_SOURCE_MISSING', message: 'Say where the number was confirmed (a letter, a page, a person and a date).' })
  if (!filled(data.verifiedAt)) out.push({ code: 'CONTACT_DATE_INVALID', message: 'Give the date the number was confirmed.' })
  else {
    const t = Date.parse(data.verifiedAt)
    if (Number.isNaN(t)) out.push({ code: 'CONTACT_DATE_INVALID', message: 'The confirmation date is not a valid date.' })
    else if (t > now.getTime() + 24 * 3_600_000) out.push({ code: 'CONTACT_DATE_FUTURE', message: 'The confirmation date is in the future.' })
  }
  return out
}

/** Field check in the admin: only the number's form; the rest is checked when publishing. */
export const contactNumberValidate = (value: unknown): true | string => {
  if (!filled(value)) return true
  return normalizeWhatsAppNumber(value) === null
    ? 'Write the number with its country code, for example +92 300 1234567, or as a local mobile number, 0300 1234567.'
    : true
}
