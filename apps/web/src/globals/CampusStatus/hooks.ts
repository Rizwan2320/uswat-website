import { revalidatePath, revalidateTag } from 'next/cache'
import {
  APIError,
  type GlobalAfterChangeHook,
  type GlobalBeforeChangeHook,
  type GlobalBeforeOperationHook,
} from 'payload'

import { campusPublishProblems, type CampusStatusData } from '../../governance/campusStatus'
import { mayPublishHome } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'

/** The cache tag the site reader uses; every save refreshes it. */
export const CAMPUS_TAG = 'global_campus-status'

const publishForbidden = () =>
  new APIError(
    'Only an approver, site manager or platform admin can publish or change the campus status. Save it as a draft and ask an approver.',
    403,
    { code: 'CAMPUS_PUBLISH_FORBIDDEN' },
    true,
  )

export function refreshCampusStatus(log: { error: (o: unknown, m?: string) => void }): void {
  try {
    revalidateTag(CAMPUS_TAG, 'max')
    // The strip is on every page, so every page is refreshed, not only the home page.
    revalidatePath('/', 'layout')
  } catch (err) {
    log.error({ err }, 'Could not refresh the site after a change to the campus status')
  }
}

export const campusBeforeChange: GlobalBeforeChangeHook = ({ data, req }) => {
  if (data?._status !== 'published') return data
  if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  const problems = campusPublishProblems(data as CampusStatusData, new Date())
  if (problems.length > 0) {
    throw new APIError(
      `The campus status cannot be published yet. ${problems.map((p) => p.message).join(' ')}`,
      400,
      { code: 'CAMPUS_PROBLEM', problems: problems.map((p) => p.code) },
      true,
    )
  }
  return data
}

/** Restoring an older version publishes it, so it needs the same authority as publishing. */
export const campusBeforeOperation: GlobalBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'restoreVersion' && !(args as { draft?: boolean }).draft) {
    if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  }
  return args
}

export const campusAfterChange: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) refreshCampusStatus(payload.logger)
  return doc
}
