import { revalidatePath, revalidateTag } from 'next/cache'
import {
  APIError,
  type GlobalAfterChangeHook,
  type GlobalBeforeChangeHook,
  type GlobalBeforeOperationHook,
} from 'payload'

import { bannerPublishProblems, type BannerData } from '../../governance/emergencyBanner'
import { mayPublishHome } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'

/** The cache tag the site reader uses; every save refreshes it. */
export const BANNER_TAG = 'global_emergency-banner'

const publishForbidden = () =>
  new APIError(
    'Only an approver, site manager or platform admin can publish or take down the emergency banner. Save it as a draft and ask an approver.',
    403,
    { code: 'BANNER_PUBLISH_FORBIDDEN' },
    true,
  )

export function refreshBanner(log: { error: (o: unknown, m?: string) => void }): void {
  try {
    revalidateTag(BANNER_TAG, 'max')
    // The banner is on every page, so every page is refreshed, not only the home page.
    revalidatePath('/', 'layout')
  } catch (err) {
    log.error({ err }, 'Could not refresh the site after a change to the emergency banner')
  }
}

export const bannerBeforeChange: GlobalBeforeChangeHook = ({ data, req }) => {
  if (data?._status !== 'published') return data
  if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  const problems = bannerPublishProblems(data as BannerData, new Date())
  if (problems.length > 0) {
    throw new APIError(
      `The emergency banner cannot be published yet. ${problems.map((p) => p.message).join(' ')}`,
      400,
      { code: 'BANNER_PROBLEM', problems: problems.map((p) => p.code) },
      true,
    )
  }
  return data
}

/** Restoring an older version publishes it, so it needs the same authority as publishing. */
export const bannerBeforeOperation: GlobalBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'restoreVersion' && !(args as { draft?: boolean }).draft) {
    if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  }
  return args
}

export const bannerAfterChange: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) refreshBanner(payload.logger)
  return doc
}
