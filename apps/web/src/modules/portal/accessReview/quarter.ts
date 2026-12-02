/**
 * Calendar quarters in Pakistan time (UTC+5, no daylight saving), written "2026-Q4" (FP-30, ADR-0034). Pure.
 * The instant is shifted by five hours and read as UTC, so the answer is the same on any server whatever its own time zone.
 */
const PKT_OFFSET_MS = 5 * 60 * 60 * 1000

export const QUARTER = /^[0-9]{4}-Q[1-4]$/

export function quarterOf(ms: number): string {
  const d = new Date(ms + PKT_OFFSET_MS)
  return `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`
}

/** "2026-Q4" as "Q4 2026" for the screen. Anything else comes back unchanged. */
export function quarterLabel(q: string): string {
  const m = /^([0-9]{4})-Q([1-4])$/.exec(q)
  return m ? `Q${m[2]} ${m[1]}` : q
}

/** The last day of the quarter in Pakistan time, as a UTC instant at 23:59:59.999 Pakistan time. Shown as "due by". */
export function quarterEnd(q: string): number | null {
  const m = /^([0-9]{4})-Q([1-4])$/.exec(q)
  if (!m) return null
  const year = Number(m[1])
  const nextMonth = Number(m[2]) * 3 // 3, 6, 9 or 12 (zero-based month after the quarter)
  return Date.UTC(year, nextMonth, 1) - PKT_OFFSET_MS - 1
}

/** A date as people in Pakistan write it ("2 December 2026"), read in Pakistan time. */
export function dateLabel(ms: number): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Karachi' }).format(new Date(ms))
}
