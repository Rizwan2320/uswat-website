import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { CALCULATORS_TAG } from '../../globals/AdmissionCalculators/hooks'
import type { CalculatorsData } from '../../governance/calculators'

import { toCalculators, type CalculatorsView } from './map'

/**
 * Reads the published `admission-calculators` global, without a user and without drafts, so only the published version can
 * reach a visitor. Cached for a minute and refreshed by tag on every save. Any failure (no database, an empty global) gives the
 * Sample values: the page never breaks and never shows an unlabelled guess.
 */
async function readUncached(): Promise<CalculatorsView> {
  try {
    const payload = await getPayload({ config: configPromise })
    const doc = await payload.findGlobal({ slug: 'admission-calculators', draft: false, overrideAccess: false, depth: 0 })
    return toCalculators(doc as unknown as CalculatorsData)
  } catch {
    return toCalculators(null)
  }
}

export const readCalculators = (): Promise<CalculatorsView> =>
  unstable_cache(readUncached, ['admissions', 'calculators'], { revalidate: 60, tags: [CALCULATORS_TAG] })()
