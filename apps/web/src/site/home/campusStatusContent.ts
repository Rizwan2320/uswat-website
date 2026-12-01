import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { CAMPUS_TAG } from '../../globals/CampusStatus/hooks'

import type { CampusStatusDoc } from './campusStatusMap'

/**
 * Reads the published `campus-status` global. Read without a user and without drafts, so only the published version can
 * reach a visitor. Cached for a minute and refreshed by tag on every save. Any failure (no database, an empty global)
 * returns null: nothing is drawn, never a broken page.
 */
async function readUncached(): Promise<CampusStatusDoc | null> {
  try {
    const payload = await getPayload({ config: configPromise })
    return (await payload.findGlobal({
      slug: 'campus-status',
      draft: false,
      overrideAccess: false,
      depth: 0,
    })) as unknown as CampusStatusDoc
  } catch {
    return null
  }
}

export const readCampusStatus = (): Promise<CampusStatusDoc | null> =>
  unstable_cache(readUncached, ['campus', 'status'], { revalidate: 60, tags: [CAMPUS_TAG] })()
