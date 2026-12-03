import { revalidatePath, revalidateTag } from 'next/cache'
import {
  APIError,
  type GlobalAfterChangeHook,
  type GlobalBeforeChangeHook,
  type GlobalBeforeOperationHook,
} from 'payload'

import { contactPublishProblems, type AdmissionsContactData } from '../../governance/admissionsContact'
import { mayPublishHome } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'

/** The cache tag the site reader uses; every save refreshes it. */
export const CONTACT_TAG = 'global_admissions-contact'

const publishForbidden = () =>
  new APIError(
    'Only an approver, site manager or platform admin can publish or change the admissions contact. Save it as a draft and ask an approver.',
    403,
    { code: 'CONTACT_PUBLISH_FORBIDDEN' },
    true,
  )

export function refreshAdmissionsContact(log: { error: (o: unknown, m?: string) => void }): void {
  try {
    revalidateTag(CONTACT_TAG, 'max')
    // The button is on every page, so every page is refreshed.
    revalidatePath('/', 'layout')
  } catch (err) {
    log.error({ err }, 'Could not refresh the site after a change to the admissions contact')
  }
}

export const contactBeforeChange: GlobalBeforeChangeHook = ({ data, req }) => {
  if (data?._status !== 'published') return data
  if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  const problems = contactPublishProblems(data as AdmissionsContactData, new Date())
  if (problems.length > 0) {
    throw new APIError(
      `The admissions contact cannot be published yet. ${problems.map((p) => p.message).join(' ')}`,
      400,
      { code: 'CONTACT_PROBLEM', problems: problems.map((p) => p.code) },
      true,
    )
  }
  return data
}

/** Restoring an older version publishes it, so it needs the same authority as publishing. */
export const contactBeforeOperation: GlobalBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'restoreVersion' && !(args as { draft?: boolean }).draft) {
    if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  }
  return args
}

export const contactAfterChange: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) refreshAdmissionsContact(payload.logger)
  return doc
}
