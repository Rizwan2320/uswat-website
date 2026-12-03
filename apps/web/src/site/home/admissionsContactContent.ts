import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { CONTACT_TAG } from '../../globals/AdmissionsContact/hooks'

import type { AdmissionsContactDoc } from './admissionsContactMap'

/**
 * Reads the published `admissions-contact` global. Read without a user and without drafts, so only the published version can
 * reach a visitor. Cached for a minute and refreshed by tag on every save. Any failure (no database, an empty global)
 * returns null: no button, never a broken page.
 */
async function readUncached(): Promise<AdmissionsContactDoc | null> {
  try {
    const payload = await getPayload({ config: configPromise })
    return (await payload.findGlobal({
      slug: 'admissions-contact',
      draft: false,
      overrideAccess: false,
      depth: 0,
    })) as unknown as AdmissionsContactDoc
  } catch {
    return null
  }
}

export const readAdmissionsContact = (): Promise<AdmissionsContactDoc | null> =>
  unstable_cache(readUncached, ['admissions', 'contact'], { revalidate: 60, tags: [CONTACT_TAG] })()
