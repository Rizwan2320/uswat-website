/** Builds the access-review services for pages and actions from the session. Nothing here reads a request value. */
import { readPortalConfig } from '../../identity/config'
import { getIdentityPool } from '../../identity/db'
import { strongReviewer, strongVerifier } from '../server'
import { createPgAccessReviewStore } from './pgStore'
import { quarterOf } from './quarter'
import { createAccessReviewService } from './service'

function store() {
  const config = readPortalConfig(process.env)
  if (!config.enabled) throw new Error('portal disabled')
  return createPgAccessReviewStore(getIdentityPool(config.databaseUrl))
}

/** For a head of department: their own department's review. */
export function headReviewService(path: string) {
  return createAccessReviewService({ store: store(), getActor: () => strongReviewer(path) })
}

/** For the Registrar: which departments have reviewed, and who was flagged. */
export function registrarReviewService(path: string) {
  return createAccessReviewService({ store: store(), getActor: () => strongVerifier(path) })
}

/** The quarter ("2026-Q4") whose review this head still owes, or null. Display only; the page checks the role itself. */
export async function reviewDueQuarter(userId: string): Promise<string | null> {
  const config = readPortalConfig(process.env)
  if (!config.enabled) return null
  const quarter = quarterOf(Date.now())
  return (await store().isDue(userId, quarter).catch(() => false)) ? quarter : null
}
