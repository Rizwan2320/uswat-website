import { portalHrefValidate } from './homeContent'

/** One reason a banner cannot be published yet. */
export interface BannerProblem {
  code: 'BANNER_MESSAGE_MISSING' | 'BANNER_UNTIL_INVALID' | 'BANNER_UNTIL_PAST' | 'BANNER_BUTTON_INCOMPLETE'
  message: string
}

/**
 * The emergency banner (plan 5.4 EmergencyBanner; emergency notices are high-impact, plan 7.3).
 * Pure module: the admin's save hook and the site share these rules and are unit-tested without a database.
 * Who may publish is the same as for the home page (`mayPublishHome`), so there is one rule to remember.
 */
export const BANNER_KINDS = ['notice', 'warning', 'emergency'] as const
export type BannerKind = (typeof BANNER_KINDS)[number]

/** Shown in the admin and, in words, on the banner itself so the kind never rests on colour alone. */
export const BANNER_KIND_LABELS: Record<BannerKind, string> = {
  notice: 'Notice',
  warning: 'Warning',
  emergency: 'Emergency',
}

export const BANNER_LIMITS = { heading: 80, message: 280, linkLabel: 40 } as const

export type BannerData = {
  active?: boolean | null
  kind?: string | null
  heading?: string | null
  message?: string | null
  linkLabel?: string | null
  linkUrl?: string | null
  showUntil?: string | null
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/**
 * Why a banner that is switched on cannot be published yet. A banner that is off may be published with any
 * content (that is how an old one is taken down). `now` is a parameter so the rule is testable.
 */
export function bannerPublishProblems(data: BannerData | null | undefined, now: Date): BannerProblem[] {
  if (!data?.active) return []
  const out: BannerProblem[] = []
  if (!filled(data.message))
    out.push({
      code: 'BANNER_MESSAGE_MISSING',
      message: 'The banner is switched on but has no message. Write the message, or switch the banner off.',
    })
  if (filled(data.showUntil)) {
    const t = Date.parse(data.showUntil)
    if (Number.isNaN(t))
      out.push({ code: 'BANNER_UNTIL_INVALID', message: 'The "Hide it after" time is not a valid date and time.' })
    else if (t <= now.getTime())
      out.push({
        code: 'BANNER_UNTIL_PAST',
        message: 'The "Hide it after" time has already passed, so the banner would never show. Choose a later time or clear it.',
      })
  }
  if (filled(data.linkLabel) !== filled(data.linkUrl))
    out.push({
      code: 'BANNER_BUTTON_INCOMPLETE',
      message: 'The button needs both its text and its link, or neither.',
    })
  return out
}

export { portalHrefValidate as bannerLinkValidate }
