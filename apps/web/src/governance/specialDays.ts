/**
 * Special days: a temporary layer on top of the normal site (owner request 2026-11-29, docs/briefs/special-days.md).
 * Pure module: the admin's save hook, the site and the unit tests share these rules, and nothing here touches a database.
 *
 * A day is either yearly (a fixed date such as 14 August, repeated every year) or one-off (its own start and end, with a
 * "tentative" tick for moon-based days such as Eid). Dates are Pakistan time (UTC+5, no daylight saving).
 * Three levels decide what the site draws:
 *  - major:    greeting slide first in the hero, a ribbon under the top bar, an optional full-screen greeting (a picture for a few seconds), a footer line;
 *  - standard: one greeting slide, and a slim ribbon only if ribbon text is filled in;
 *  - quiet:    no festive parts: a calm ribbon and slide, a muted look, no popup, no footer line. A quiet day wins over any
 *              other day active at the same time, which then draws nothing.
 */

export const SPECIAL_LEVELS = ['major', 'standard', 'quiet'] as const
export type SpecialLevel = (typeof SPECIAL_LEVELS)[number]

export const SPECIAL_LEVEL_LABELS: Record<SpecialLevel, string> = {
  major: 'Major (greeting slide, ribbon, optional full-screen greeting, footer line)',
  standard: 'Standard (one greeting slide, optional ribbon)',
  quiet: 'Quiet or solemn (calm message, muted look)',
}

/** Optional festive look of a day (ornaments on the greeting slide, the ribbon and the logo). A quiet day ignores it. */
export const SPECIAL_THEMES = ['none', 'crescent', 'national', 'sparkle', 'learning', 'nature'] as const
export type SpecialTheme = (typeof SPECIAL_THEMES)[number]

export const SPECIAL_THEME_LABELS: Record<SpecialTheme, string> = {
  none: 'None (plain)',
  crescent: 'Crescent and lanterns (Eid, Rabi ul Awal)',
  national: 'National (flag bunting, star and crescent)',
  sparkle: 'Celebration (sparkles)',
  learning: 'Learning (books and pencils)',
  nature: 'Nature (mountains and leaves)',
}

/** What happens to the university crest in the top bar: nothing, a small badge and glow beside it, or a picture in its place. */
export const LOGO_STYLES = ['none', 'badge', 'custom'] as const
export type LogoStyle = (typeof LOGO_STYLES)[number]

export const LOGO_STYLE_LABELS: Record<LogoStyle, string> = {
  none: 'Unchanged crest',
  badge: 'Crest with a small badge and glow (the crest itself is not altered)',
  custom: 'A special logo picture instead of the crest, for the day',
}

/** The look the site draws: a quiet day is always "calm" (no festive ornaments, only a black mourning ribbon on the crest). */
export type EffectiveTheme = Exclude<SpecialTheme, 'none'> | 'calm'
export function effectiveTheme(level: SpecialLevel, theme: unknown): EffectiveTheme | null {
  if (level === 'quiet') return 'calm'
  return (SPECIAL_THEMES as readonly unknown[]).includes(theme) && theme !== 'none' ? (theme as EffectiveTheme) : null
}

export const SPECIAL_LIMITS = {
  headline: 80,
  message: 280,
  ribbon: 140,
  popupTitle: 80,
  popupMessage: 400,
  splashMin: 3,
  splashMax: 10,
  splashDefault: 5,
  footerLine: 140,
  linkLabel: 40,
  lengthDays: 14,
} as const

/** Pakistan Standard Time is UTC+5 all year. */
export const PKT_OFFSET_MS = 5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/** The fields of a special day that the rules read (the admin's saved shape). */
export type SpecialDayData = {
  level?: string | null
  repeats?: boolean | null
  month?: number | null
  day?: number | null
  lengthDays?: number | null
  startsAt?: string | null
  endsAt?: string | null
  tentative?: boolean | null
  headline?: string | null
  message?: string | null
  ribbonText?: string | null
  linkLabel?: string | null
  linkUrl?: string | null
  popupEnabled?: boolean | null
  popupTitle?: string | null
  popupMessage?: string | null
  /** The full-screen greeting picture (an id or a populated record; the rules only ask whether one is chosen). */
  splashImage?: unknown
  /** How long the full-screen greeting stays, in seconds. */
  splashSeconds?: number | null
  /** Hide the normal hero slides for the day: the hero shows only the greeting. */
  greetingOnly?: boolean | null
  footerLine?: string | null
  theme?: string | null
  logoStyle?: string | null
  /** The picture for a special logo: an id or a populated record; the rules only ask whether one is chosen. */
  logoImage?: unknown
}

export type SpecialWindow = { start: number; end: number }

export const isLevel = (v: unknown): v is SpecialLevel => (SPECIAL_LEVELS as readonly unknown[]).includes(v)

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

export function daysInMonth(month: number, year: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

/** The calendar year in Pakistan at this moment. */
const pakistanYear = (nowMs: number) => new Date(nowMs + PKT_OFFSET_MS).getUTCFullYear()

/**
 * Every window of a day that could contain `now`: for a yearly day, last year's, this year's and next year's occurrence
 * (so a window that crosses New Year is found, and 29 February is skipped in a year that has none); for a one-off day, its
 * own window. A window runs from the start of the first day to the end of the last day, Pakistan time.
 */
export function windowsOf(d: SpecialDayData, now: Date): SpecialWindow[] {
  if (d.repeats) {
    const length = isInt(d.lengthDays, 1, SPECIAL_LIMITS.lengthDays) ? d.lengthDays : 1
    if (!isInt(d.month, 1, 12) || !isInt(d.day, 1, 31)) return []
    const year = pakistanYear(now.getTime())
    const out: SpecialWindow[] = []
    for (const y of [year - 1, year, year + 1]) {
      if (d.day > daysInMonth(d.month, y)) continue
      const start = Date.UTC(y, d.month - 1, d.day) - PKT_OFFSET_MS
      out.push({ start, end: start + length * DAY_MS })
    }
    return out
  }
  if (!filled(d.startsAt) || !filled(d.endsAt)) return []
  const start = Date.parse(d.startsAt)
  const end = Date.parse(d.endsAt)
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return []
  return [{ start, end }]
}

/** The window that contains `now`, or null. */
export function activeWindow(d: SpecialDayData, now: Date): SpecialWindow | null {
  const t = now.getTime()
  return windowsOf(d, now).find((w) => w.start <= t && t < w.end) ?? null
}

/** The next window that starts after `now` (for the admin's "next time" hint and for tests). */
export function nextWindow(d: SpecialDayData, now: Date): SpecialWindow | null {
  const t = now.getTime()
  const later = windowsOf(d, now).filter((w) => w.start > t)
  return later.length > 0 ? later.reduce((a, b) => (a.start <= b.start ? a : b)) : null
}

/** A day the site may draw: an id, its saved fields, and the picture and link the site has already resolved. */
export type SpecialDayView = SpecialDayData & {
  id: string | number
  title?: string | null
}

export type ActiveDay<T extends SpecialDayView> = { day: T; level: SpecialLevel; window: SpecialWindow }

const RANK: Record<SpecialLevel, number> = { quiet: 3, major: 2, standard: 1 }

/** The days whose window contains `now`, most important first (quiet, major, standard), then the one ending soonest. */
export function activeDays<T extends SpecialDayView>(days: readonly T[], now: Date): ActiveDay<T>[] {
  const out: ActiveDay<T>[] = []
  for (const day of days) {
    if (!isLevel(day.level)) continue
    const window = activeWindow(day, now)
    if (window) out.push({ day, level: day.level, window })
  }
  return out.sort(
    (a, b) =>
      RANK[b.level] - RANK[a.level] ||
      a.window.end - b.window.end ||
      String(a.day.id).localeCompare(String(b.day.id)),
  )
}

/** What the site draws right now. Every part carries the moment it stops, so the browser can hide it without a reload. */
export type Treatment<T extends SpecialDayView> = {
  muted: { until: number } | null
  ribbon: { day: T; level: SpecialLevel; text: string; until: number } | null
  slides: { day: T; level: SpecialLevel; until: number }[]
  popup: { day: T; until: number } | null
  footer: { text: string; until: number } | null
  /** What happens to the crest in the top bar. `theme` is what the badge shows (a quiet day: a mourning ribbon). */
  logo: { day: T; level: SpecialLevel; style: 'badge' | 'custom'; theme: EffectiveTheme; until: number } | null
}

export const NO_TREATMENT: Treatment<never> = { muted: null, ribbon: null, slides: [], popup: null, footer: null, logo: null }

export const MAX_GREETING_SLIDES = 2

const hasPicture = (v: unknown) => v != null && v !== '' && v !== false

/** Seconds the full-screen greeting stays: the day's own number kept between 3 and 10, else 5. */
export function splashSecondsOf(d: { splashSeconds?: number | null }): number {
  const n = d.splashSeconds
  if (typeof n !== 'number' || !Number.isFinite(n)) return SPECIAL_LIMITS.splashDefault
  return Math.min(SPECIAL_LIMITS.splashMax, Math.max(SPECIAL_LIMITS.splashMin, Math.round(n)))
}

/** The first active day (in the order given) that changes the crest. A custom logo needs its picture, else it is a badge. */
function logoOf<T extends SpecialDayView>(list: readonly ActiveDay<T>[]): Treatment<T>['logo'] {
  for (const a of list) {
    const style = a.day.logoStyle
    if (style !== 'badge' && style !== 'custom') continue
    if (style === 'custom' && !hasPicture(a.day.logoImage)) continue
    return {
      day: a.day,
      level: a.level,
      style,
      theme: effectiveTheme(a.level, a.day.theme) ?? 'sparkle',
      until: a.window.end,
    }
  }
  return null
}

export function treatmentFor<T extends SpecialDayView>(days: readonly T[], now: Date): Treatment<T> {
  const active = activeDays(days, now)
  if (active.length === 0) return NO_TREATMENT

  const quiet = active.find((a) => a.level === 'quiet')
  if (quiet) {
    const text = filled(quiet.day.ribbonText) ? quiet.day.ribbonText : (quiet.day.headline ?? '')
    return {
      muted: { until: quiet.window.end },
      ribbon: filled(text) ? { day: quiet.day, level: 'quiet', text, until: quiet.window.end } : null,
      slides: [{ day: quiet.day, level: 'quiet', until: quiet.window.end }],
      popup: null,
      footer: null,
      logo: logoOf([quiet]),
    }
  }

  const majors = active.filter((a) => a.level === 'major')
  const standards = active.filter((a) => a.level === 'standard')

  const ribbonOf = (a: ActiveDay<T>) =>
    filled(a.day.ribbonText) ? { day: a.day, level: a.level, text: a.day.ribbonText, until: a.window.end } : null
  const ribbon = majors.map(ribbonOf).find(Boolean) ?? standards.map(ribbonOf).find(Boolean) ?? null

  const popupDay = majors.find((a) => a.day.popupEnabled && (filled(a.day.popupMessage) || hasPicture(a.day.splashImage)))
  const footerDay = majors.find((a) => filled(a.day.footerLine))

  return {
    muted: null,
    ribbon,
    slides: [...majors, ...standards]
      .slice(0, MAX_GREETING_SLIDES)
      .map((a) => ({ day: a.day, level: a.level, until: a.window.end })),
    popup: popupDay ? { day: popupDay.day, until: popupDay.window.end } : null,
    footer: footerDay ? { text: footerDay.day.footerLine as string, until: footerDay.window.end } : null,
    logo: logoOf([...majors, ...standards]),
  }
}

/** One reason a special day cannot be published yet. */
export interface SpecialDayProblem {
  code:
    | 'SPECIAL_LEVEL_MISSING'
    | 'SPECIAL_HEADLINE_MISSING'
    | 'SPECIAL_MESSAGE_MISSING'
    | 'SPECIAL_DATE_INVALID'
    | 'SPECIAL_RANGE_INVALID'
    | 'SPECIAL_ENDED'
    | 'SPECIAL_TENTATIVE_YEARLY'
    | 'SPECIAL_RIBBON_MISSING'
    | 'SPECIAL_POPUP_INCOMPLETE'
    | 'SPECIAL_POPUP_LEVEL'
    | 'SPECIAL_BUTTON_INCOMPLETE'
    | 'SPECIAL_LOGO_IMAGE_MISSING'
  message: string
}

/**
 * Why a special day cannot be published yet. Drafts may be incomplete. `now` is a parameter so the rule is testable.
 * A one-off day that has already ended cannot be published (it would never show); take an old one down by unpublishing.
 */
export function specialDayPublishProblems(
  data: SpecialDayData & { headline?: string | null },
  now: Date,
): SpecialDayProblem[] {
  const out: SpecialDayProblem[] = []
  const add = (code: SpecialDayProblem['code'], message: string) => out.push({ code, message })

  if (!isLevel(data.level)) {
    add('SPECIAL_LEVEL_MISSING', 'Choose the level of this day: Major, Standard or Quiet.')
  }
  if (!filled(data.headline)) add('SPECIAL_HEADLINE_MISSING', 'Write the headline of the greeting.')
  if (!filled(data.message)) add('SPECIAL_MESSAGE_MISSING', 'Write the greeting message.')

  if (data.repeats) {
    if (!isInt(data.month, 1, 12) || !isInt(data.day, 1, 31) || data.day > daysInMonth(data.month, 2024)) {
      add('SPECIAL_DATE_INVALID', 'Choose a real month and day for the yearly date (29 February is allowed).')
    }
    if (data.lengthDays != null && !isInt(data.lengthDays, 1, SPECIAL_LIMITS.lengthDays)) {
      add('SPECIAL_RANGE_INVALID', `The number of days must be between 1 and ${SPECIAL_LIMITS.lengthDays}.`)
    }
    if (data.tentative) {
      add(
        'SPECIAL_TENTATIVE_YEARLY',
        'A tentative day is a one-off entry: moon-based days move every year. Switch off "Repeats every year" and enter its own start and end.',
      )
    }
  } else {
    const start = filled(data.startsAt) ? Date.parse(data.startsAt) : NaN
    const end = filled(data.endsAt) ? Date.parse(data.endsAt) : NaN
    if (Number.isNaN(start) || Number.isNaN(end)) {
      add('SPECIAL_DATE_INVALID', 'Enter the start and the end of the day, or switch on "Repeats every year" and choose its date.')
    } else if (end <= start) {
      add('SPECIAL_RANGE_INVALID', 'The end must be after the start.')
    } else if (end <= now.getTime()) {
      add('SPECIAL_ENDED', 'This day has already ended, so it would never show. Choose later dates, or unpublish an old day instead.')
    }
  }

  if ((data.level === 'major' || data.level === 'quiet') && !filled(data.ribbonText)) {
    add('SPECIAL_RIBBON_MISSING', 'Major and Quiet days need the short ribbon text shown under the top bar.')
  }
  if (data.popupEnabled) {
    if (data.level !== 'major') {
      add('SPECIAL_POPUP_LEVEL', 'Only a Major day may have a full-screen greeting. Switch it off, or make this a Major day.')
    } else if (!filled(data.popupMessage) && !hasPicture(data.splashImage)) {
      add('SPECIAL_POPUP_INCOMPLETE', 'The full-screen greeting is switched on but has neither a picture nor a message.')
    }
  }
  if (filled(data.linkLabel) !== filled(data.linkUrl)) {
    add('SPECIAL_BUTTON_INCOMPLETE', 'The button needs both its text and its link, or neither.')
  }
  if (data.logoStyle === 'custom' && !hasPicture(data.logoImage)) {
    add('SPECIAL_LOGO_IMAGE_MISSING', 'Choose the special logo picture, or pick "Crest with a small badge" or "Unchanged crest".')
  }
  return out
}
