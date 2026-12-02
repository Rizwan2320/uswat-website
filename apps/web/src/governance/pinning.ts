import type { Where } from 'payload'

/**
 * Pinned notices (owner request 2026-12-01, docs/briefs/pinned-notices.md). A notice can be held at the top of the
 * Notices list and the home page notices box until a date, then it drops back into date order by itself.
 *
 * This is NOT `governance.pinned` ("Keep in current lists"), which only stops a notice ageing out after 90 days.
 */

/** At most this many pinned notices are shown; the newest win and the rest wait in normal order. */
export const MAX_PINNED = 3

export type PinData = { pinToTop?: boolean | null; pinUntil?: string | null }

/** Pinned now: ticked, and either no end date or an end date still ahead. An unreadable date counts as no end date. */
export function pinIsActive(d: PinData | null | undefined, now: Date): boolean {
  if (!d || d.pinToTop !== true) return false
  if (typeof d.pinUntil !== 'string' || d.pinUntil.trim() === '') return true
  const end = Date.parse(d.pinUntil)
  return Number.isNaN(end) ? true : end > now.getTime()
}

/** The database filter for the same rule, so the list reads only active pins. */
export function pinnedWhere(now: Date): Where {
  return {
    and: [
      { pinToTop: { equals: true } },
      { or: [{ pinUntil: { exists: false } }, { pinUntil: { greater_than: now.toISOString() } }] },
    ],
  }
}
