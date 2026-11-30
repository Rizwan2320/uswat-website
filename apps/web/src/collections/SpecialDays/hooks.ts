import { revalidatePath, revalidateTag } from 'next/cache'
import {
  APIError,
  type CollectionAfterChangeHook,
  type CollectionAfterDeleteHook,
  type CollectionBeforeChangeHook,
  type CollectionBeforeOperationHook,
} from 'payload'

import { mayPublishHome } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'
import { specialDayPublishProblems, type SpecialDayData } from '../../governance/specialDays'

/** The cache tag the site reader uses; every save refreshes it. */
export const SPECIAL_DAYS_TAG = 'collection_special-days'

const publishForbidden = () =>
  new APIError(
    'Only an approver, site manager or platform admin can publish or take down a special day. Save it as a draft and ask an approver.',
    403,
    { code: 'SPECIAL_DAY_PUBLISH_FORBIDDEN' },
    true,
  )

export function refreshSpecialDays(log: { error: (o: unknown, m?: string) => void }): void {
  try {
    revalidateTag(SPECIAL_DAYS_TAG, 'max')
    // A special day shows on every page (ribbon, footer, muted look) and on the home page (slide), so every page is refreshed.
    revalidatePath('/', 'layout')
  } catch (err) {
    log.error({ err }, 'Could not refresh the site after a change to a special day')
  }
}

export const specialDayBeforeChange: CollectionBeforeChangeHook = ({ data, originalDoc, req }) => {
  if (data?._status !== 'published') return data
  if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  const problems = specialDayPublishProblems({ ...(originalDoc ?? {}), ...data } as SpecialDayData, new Date())
  if (problems.length > 0) {
    throw new APIError(
      `This special day cannot be published yet. ${problems.map((p) => p.message).join(' ')}`,
      400,
      { code: 'SPECIAL_DAY_PROBLEM', problems: problems.map((p) => p.code) },
      true,
    )
  }
  return data
}

/** Restoring an older version publishes it, so it needs the same authority as publishing. */
export const specialDayBeforeOperation: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'restoreVersion' && !(args as { draft?: boolean }).draft) {
    if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  }
  return args
}

export const specialDayAfterChange: CollectionAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) refreshSpecialDays(payload.logger)
  return doc
}

export const specialDayAfterDelete: CollectionAfterDeleteHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) refreshSpecialDays(payload.logger)
  return doc
}
