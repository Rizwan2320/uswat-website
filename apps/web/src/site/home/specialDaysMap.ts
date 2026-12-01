import type { SpecialDayData, SpecialDayView } from '../../governance/specialDays'
import { isSafeHref } from '../../utilities/safeHref'
import type { SiteImage } from '../content/types'

/** A published `special-days` document as the site reads it (the picture and the news post are populated at depth 1). */
export type SpecialDayDoc = SpecialDayData & {
  id: string | number
  title?: string | null
  photo?: { url?: string | null; alt?: string | null; width?: number | null; height?: number | null } | number | null
  newsPost?: { slug?: string | null } | number | null
  splashImage?: { url?: string | null; width?: number | null; height?: number | null } | number | null
  logoImage?: { url?: string | null; width?: number | null; height?: number | null } | number | null
}

/** What the site draws from one day: the saved fields, a usable picture, and one link at most. */
export type SiteSpecialDay = SpecialDayView & {
  photo: SiteImage | null
  /** The button: its own link, else the related news post. Absent when neither is usable. */
  cta: { label: string; href: string } | null
  /** The special logo picture, when one is chosen and usable (address and size). The crest is used otherwise. */
  logo: { src: string; width: number; height: number } | null
  /** The full-screen greeting picture, when chosen and usable. */
  splash: { src: string; width: number; height: number } | null
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null

/**
 * Turns the saved days into what the site needs. A picture is used only when it has an address, a description and a size.
 * The button comes from its own link when that passes `isSafeHref` (the admin checks it at save, this checks it again),
 * else from the related news post (`/posts/{slug}`). Which days are active now is decided later, from the clock.
 */
export function toSpecialDays(docs: readonly SpecialDayDoc[] | null | undefined): SiteSpecialDay[] {
  const out: SiteSpecialDay[] = []
  for (const doc of docs ?? []) {
    if (!doc || doc.id == null) continue
    const m = doc.photo
    const photo: SiteImage | null =
      isObj(m) && filled(m.url) && filled(m.alt) && typeof m.width === 'number' && typeof m.height === 'number'
        ? { src: m.url, alt: m.alt, width: m.width, height: m.height }
        : null

    let cta: SiteSpecialDay['cta'] = null
    if (filled(doc.linkUrl) && isSafeHref(doc.linkUrl)) {
      cta = { label: filled(doc.linkLabel) ? doc.linkLabel.trim() : 'Read more', href: doc.linkUrl.trim() }
    } else if (isObj(doc.newsPost) && filled(doc.newsPost.slug)) {
      cta = { label: filled(doc.linkLabel) ? doc.linkLabel.trim() : 'Read more', href: `/posts/${doc.newsPost.slug}` }
    }
    const l = doc.logoImage
    const logo =
      isObj(l) && filled(l.url) && typeof l.width === 'number' && typeof l.height === 'number'
        ? { src: l.url, width: l.width, height: l.height }
        : null
    const sp = doc.splashImage
    const splash =
      isObj(sp) && filled(sp.url) && typeof sp.width === 'number' && typeof sp.height === 'number'
        ? { src: sp.url, width: sp.width, height: sp.height }
        : null
    // A custom logo with no usable picture falls back to the badge, never to a broken image.
    out.push({ ...doc, photo, cta, logo, logoImage: logo, splash, splashImage: splash, ...(doc.logoStyle === 'custom' && !logo ? { logoStyle: 'badge' } : {}) })
  }
  return out
}
