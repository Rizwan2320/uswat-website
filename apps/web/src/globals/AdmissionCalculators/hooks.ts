import { revalidatePath, revalidateTag } from 'next/cache'
import {
  APIError,
  type GlobalAfterChangeHook,
  type GlobalBeforeChangeHook,
  type GlobalBeforeOperationHook,
} from 'payload'

import { calculatorPublishProblems, type CalculatorsData } from '../../governance/calculators'
import { mayPublishHome } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'

/** The cache tag the site reader uses; every save refreshes it. */
export const CALCULATORS_TAG = 'global_admission-calculators'

const publishForbidden = () =>
  new APIError(
    'Only an approver, site manager or platform admin can publish or change the admission calculators. Save them as a draft and ask an approver.',
    403,
    { code: 'CALCULATORS_PUBLISH_FORBIDDEN' },
    true,
  )

export function refreshCalculators(log: { error: (o: unknown, m?: string) => void }): void {
  try {
    revalidateTag(CALCULATORS_TAG, 'max')
    revalidatePath('/admissions/calculators')
  } catch (err) {
    log.error({ err }, 'Could not refresh the site after a change to the admission calculators')
  }
}

export const calculatorsBeforeChange: GlobalBeforeChangeHook = ({ data, req }) => {
  if (data?._status !== 'published') return data
  if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  const problems = calculatorPublishProblems(data as CalculatorsData, new Date())
  if (problems.length > 0) {
    throw new APIError(
      `The admission calculators cannot be published yet. ${problems.map((p) => p.message).join(' ')}`,
      400,
      { code: 'CALCULATORS_PROBLEM', problems: problems.map((p) => p.code) },
      true,
    )
  }
  return data
}

/** Restoring an older version publishes it, so it needs the same authority as publishing. */
export const calculatorsBeforeOperation: GlobalBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'restoreVersion' && !(args as { draft?: boolean }).draft) {
    if (!mayPublishHome(actorFromRequest(req))) throw publishForbidden()
  }
  return args
}

export const calculatorsAfterChange: GlobalAfterChangeHook = ({ doc, req: { payload, context } }) => {
  if (!context.disableRevalidate) refreshCalculators(payload.logger)
  return doc
}
