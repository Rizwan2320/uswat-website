import { BANNER_KIND_LABELS, BANNER_KINDS, type BannerData, type BannerKind } from '../../governance/emergencyBanner'
import { isSafeHref } from '../../utilities/safeHref'

/** The published `emergency-banner` global as the site reads it. */
export type BannerDoc = BannerData

/** What the banner draws. Absent means nothing is drawn. */
export type BannerView = {
  kind: BannerKind
  /** The kind as a word, so the banner never rests on colour alone. */
  kindLabel: string
  heading: string
  message: string
  link?: { label: string; href: string }
  /** ISO time after which the banner hides itself in the browser without a reload. */
  until?: string
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/**
 * The banner, or null. Nothing is drawn when it is switched off, has no message, or its "hide after" time has passed
 * (`now` is a parameter so this is testable). The button needs its text and a safe link; one of the two alone is dropped,
 * and a link that is not a site path or http(s) is dropped (the admin checks it at save, this checks it again).
 * An unknown kind falls back to Warning.
 */
export function toEmergencyBanner(doc: BannerDoc | null | undefined, now: Date): BannerView | null {
  if (!doc?.active || !filled(doc.message)) return null
  let until: string | undefined
  if (filled(doc.showUntil)) {
    const t = Date.parse(doc.showUntil)
    if (!Number.isNaN(t)) {
      if (t <= now.getTime()) return null
      until = new Date(t).toISOString()
    }
  }
  const kind = (BANNER_KINDS as readonly string[]).includes(doc.kind ?? '') ? (doc.kind as BannerKind) : 'warning'
  const link =
    filled(doc.linkLabel) && filled(doc.linkUrl) && isSafeHref(doc.linkUrl)
      ? { label: doc.linkLabel.trim(), href: doc.linkUrl.trim() }
      : undefined
  return {
    kind,
    kindLabel: BANNER_KIND_LABELS[kind],
    heading: filled(doc.heading) ? doc.heading.trim() : '',
    message: doc.message.trim(),
    ...(link ? { link } : {}),
    ...(until ? { until } : {}),
  }
}
