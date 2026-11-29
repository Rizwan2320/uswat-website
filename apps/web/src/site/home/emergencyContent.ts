import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { BANNER_TAG } from '../../globals/EmergencyBanner/hooks'

import type { BannerDoc } from './emergencyMap'

/**
 * Reads the published `emergency-banner` global. Read without a user and without drafts, so only the published
 * version can reach a visitor; the global's own access rule enforces the same. Cached for a minute and refreshed by
 * tag on every save (globals/EmergencyBanner/hooks.ts). Any failure (no database, an empty global) returns null:
 * no banner, never a broken page.
 */
async function readUncached(): Promise<BannerDoc | null> {
  try {
    const payload = await getPayload({ config: configPromise })
    return (await payload.findGlobal({
      slug: 'emergency-banner',
      draft: false,
      overrideAccess: false,
      depth: 0,
    })) as unknown as BannerDoc
  } catch {
    return null
  }
}

export const readEmergencyBanner = (): Promise<BannerDoc | null> =>
  unstable_cache(readUncached, ['emergency', 'banner'], { revalidate: 60, tags: [BANNER_TAG] })()
