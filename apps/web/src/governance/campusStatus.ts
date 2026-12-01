import { portalHrefValidate } from './homeContent'

/**
 * The campus status switch (owner request 2026-12-01, docs/briefs/campus-status.md).
 * A calm, everyday notice (closure, late start, online classes, exams, reduced services), separate from the emergency
 * banner. Pure module: the admin's save hook and the site share these rules and they are unit-tested without a database.
 * Who may publish is the same as for the emergency banner and the home page (`mayPublishHome`).
 */
export const CAMPUS_STATUSES = ['open', 'closed', 'lateStart', 'online', 'exams', 'reduced'] as const
export type CampusStatus = (typeof CAMPUS_STATUSES)[number]
/** The statuses that draw something. "open" (the default) draws nothing. */
export type ShownStatus = Exclude<CampusStatus, 'open'>

/** Shown in the admin menu and, as a word, on the strip so the status never rests on colour alone. Keys of the site's Urdu list. */
export const CAMPUS_STATUS_LABELS: Record<CampusStatus, string> = {
  open: 'Open as usual',
  closed: 'Campus closed',
  lateStart: 'Late start',
  online: 'Classes online',
  exams: 'Exams in progress',
  reduced: 'Reduced services',
}

/** Used when the editor types no sentence. They say only what the status word says, nothing more. */
export const CAMPUS_STATUS_SENTENCES: Record<ShownStatus, string> = {
  closed: 'The campus is closed.',
  lateStart: 'Classes start later than usual.',
  online: 'Classes are being held online.',
  exams: 'Examinations are in progress.',
  reduced: 'Some services are limited.',
}

export const CAMPUS_LIMITS = { message: 200, linkLabel: 40 } as const

export type CampusStatusData = {
  /** The field is called `situation`, not `status`: Payload would give a column named `status` the same enum name as the draft/published column. */
  situation?: string | null
  message?: string | null
  startsAt?: string | null
  endsAt?: string | null
  linkLabel?: string | null
  linkUrl?: string | null
}

export interface CampusProblem {
  code: 'CAMPUS_END_INVALID' | 'CAMPUS_END_PAST' | 'CAMPUS_START_INVALID' | 'CAMPUS_START_AFTER_END' | 'CAMPUS_BUTTON_INCOMPLETE'
  message: string
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

export const isShownStatus = (v: unknown): v is ShownStatus =>
  typeof v === 'string' && v !== 'open' && (CAMPUS_STATUSES as readonly string[]).includes(v)

/**
 * Why a status that is switched on cannot be published yet. "Open as usual" publishes with anything in it: that is how
 * an old closure is taken down. `now` is a parameter so the rule is testable.
 */
export function campusPublishProblems(data: CampusStatusData | null | undefined, now: Date): CampusProblem[] {
  if (!data || !isShownStatus(data.situation)) return []
  const out: CampusProblem[] = []
  const end = filled(data.endsAt) ? Date.parse(data.endsAt) : null
  const start = filled(data.startsAt) ? Date.parse(data.startsAt) : null
  if (end !== null) {
    if (Number.isNaN(end)) out.push({ code: 'CAMPUS_END_INVALID', message: 'The "Until" time is not a valid date and time.' })
    else if (end <= now.getTime())
      out.push({
        code: 'CAMPUS_END_PAST',
        message: 'The "Until" time has already passed, so the status would never show. Choose a later time or clear it.',
      })
  }
  if (start !== null && Number.isNaN(start))
    out.push({ code: 'CAMPUS_START_INVALID', message: 'The "From" time is not a valid date and time.' })
  if (start !== null && end !== null && !Number.isNaN(start) && !Number.isNaN(end) && start >= end)
    out.push({ code: 'CAMPUS_START_AFTER_END', message: 'The "From" time must be before the "Until" time.' })
  if (filled(data.linkLabel) !== filled(data.linkUrl))
    out.push({ code: 'CAMPUS_BUTTON_INCOMPLETE', message: 'The link needs both its text and its address, or neither.' })
  return out
}

export { portalHrefValidate as campusLinkValidate }
