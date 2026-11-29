/** Builds the department services for pages and actions from the session. Nothing here reads a request value. */
import { readPortalConfig } from '../../identity/config'
import { getIdentityPool } from '../../identity/db'
import { strongReviewer, strongVerifier } from '../server'
import { createPgDepartmentStore } from './pgStore'
import { createDepartmentsService } from './service'

function store() {
  const config = readPortalConfig(process.env)
  if (!config.enabled) throw new Error('portal disabled')
  return createPgDepartmentStore(getIdentityPool(config.databaseUrl))
}

/** For the Registrar: the Departments screen, role changes and the list for the forms. */
export function departmentsService(path: string) {
  return createDepartmentsService({ store: store(), getActor: () => strongVerifier(path) })
}

/** For a head of department: their own department's people. */
export function myDepartmentService(path: string) {
  return createDepartmentsService({ store: store(), getActor: () => strongReviewer(path) })
}

/** True when the account heads a department; used to show the "My department" link. */
export async function isDepartmentHead(userId: string): Promise<boolean> {
  const config = readPortalConfig(process.env)
  if (!config.enabled) return false
  return store().isHead(userId).catch(() => false)
}
