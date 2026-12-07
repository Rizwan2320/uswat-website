/**
 * A small sliding-window counter for the lookup buttons (FP-37 slice 3 follow-up). Pure: the clock is passed in.
 * It lives in the server's memory, so it limits a loop on one server process, not the sum across servers.
 */
export type WindowLimiter = { allow(key: string): boolean }

export function createWindowLimiter(opts: { max: number; windowMs: number; now?: () => number }): WindowLimiter {
  const now = opts.now ?? Date.now
  const hits = new Map<string, number[]>()
  return {
    allow(key) {
      const t = now()
      const recent = (hits.get(key) ?? []).filter((at) => t - at < opts.windowMs)
      if (recent.length >= opts.max) {
        hits.set(key, recent)
        return false
      }
      recent.push(t)
      hits.set(key, recent)
      // Keep the map small: drop keys with no recent hits when it grows.
      if (hits.size > 5000) for (const [k, v] of hits) if (v.every((at) => t - at >= opts.windowMs)) hits.delete(k)
      return true
    },
  }
}

/** At most this many harvests plus DOI lookups per person per minute. Far above hand use. */
export const LOOKUPS_PER_MINUTE = 30
