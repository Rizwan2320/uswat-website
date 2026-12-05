/** Builds the Registrar service for pages and actions from the session. Nothing here reads a request value. */
import { lookupPerson } from '../bridge/personLookup'
import { readBridgeConfig } from '../bridge/sender'
import { readPortalConfig } from '../../identity/config'
import { getIdentityPool } from '../../identity/db'
import { createPgInvitationStore } from '../../identity/invitations'
import { createPgDepartmentStore } from '../departments/pgStore'
import { mailerFromEnv } from '../mail/fromEnv'
import { strongVerifier } from '../server'
import { createInviteService } from './invite'
import { createPgRegistrarStore } from './pgStore'
import { createRegistrarService } from './service'

export function registrarService(path: string) {
  const config = readPortalConfig(process.env)
  if (!config.enabled) throw new Error('portal disabled')
  const pool = getIdentityPool(config.databaseUrl)
  return createRegistrarService({ store: createPgRegistrarStore(pool), departments: createPgDepartmentStore(pool), getVerifier: () => strongVerifier(path) })
}

async function headDepartmentOf(pool: ReturnType<typeof getIdentityPool>, userId: string): Promise<string | null> {
  const { rows } = await pool.query<{ department: string }>(
    `select d."department" from "head_role" h join "account_department" d on d."userId" = h."userId" where h."userId" = $1`,
    [userId],
  )
  return rows[0]?.department ?? null
}

/** The invitation service for pages and actions: the Registrar from the session, the portal's own origin, and the mailer in use. */
export function inviteService(path: string) {
  const config = readPortalConfig(process.env)
  if (!config.enabled) throw new Error('portal disabled')
  const pool = getIdentityPool(config.databaseUrl)
  const store = createPgRegistrarStore(pool)
  return createInviteService({ isVerifier: (id) => store.isVerifier(id), getVerifier: () => strongVerifier(path), headDepartment: (id) => headDepartmentOf(pool, id), people: { lookup: (slug) => lookupPerson(readBridgeConfig(process.env), slug) }, invitations: createPgInvitationStore(pool), departments: createPgDepartmentStore(pool), mailer: mailerFromEnv(process.env), origin: config.origin })
}

/** True when the signed-in account may use the Registrar screen; used to show the link. Needs a registered passkey. */
export async function isVerifierAccount(userId: string): Promise<boolean> {
  const config = readPortalConfig(process.env)
  if (!config.enabled) return false
  return createPgRegistrarStore(getIdentityPool(config.databaseUrl)).isVerifier(userId).catch(() => false)
}
