import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { SPECIAL_DAYS_TAG } from '../../collections/SpecialDays/hooks'

import type { SpecialDayDoc } from './specialDaysMap'

/**
 * Reads the published `special-days`. Read without a user and without drafts, so only a published day can reach a
 * visitor; the collection's own access rule enforces the same. Which of them is active right now is decided on each
 * render from the clock (site/lib/content.ts), not here, so the cache only holds the list. Cached for a minute and
 * refreshed by tag on every save. Any failure (no database, no such table yet) returns an empty list: no special day,
 * never a broken page.
 */
async function readUncached(): Promise<SpecialDayDoc[]> {
  try {
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({
      collection: 'special-days' as never,
      draft: false,
      overrideAccess: false,
      depth: 1,
      limit: 200,
      pagination: false,
    })
    return res.docs as unknown as SpecialDayDoc[]
  } catch {
    return []
  }
}

export const readSpecialDays = (): Promise<SpecialDayDoc[]> =>
  unstable_cache(readUncached, ['special', 'days'], { revalidate: 60, tags: [SPECIAL_DAYS_TAG] })()
