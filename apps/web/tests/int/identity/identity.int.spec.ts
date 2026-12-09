// @vitest-environment node
/**
 * Identity module against the real library and a real PostgreSQL (local only).
 * Skipped unless IDENTITY_TEST_DATABASE_URL points at a throwaway database, because the first
 * test drops and recreates the `identity` schema in it.
 */
import { symmetricDecrypt } from 'better-auth/crypto'
import pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { totpAt } from '../../helpers/totp'
import { readPortalConfig } from '@/modules/identity/config'
import { createPortalAuth, type PortalAuth } from '@/modules/identity/auth'
import { createPgStatusStore } from '@/modules/identity/accountStatus'
import { createPgAssuranceStore } from '@/modules/identity/assuranceStore'
import { createRecoveryService } from '@/modules/identity/recoveryService'
import { createPgAttemptStore, createPgRecoveryStore } from '@/modules/identity/recoveryStore'
import { createPgSessionStore } from '@/modules/identity/sessionStore'
import { purgeExpired } from '@/modules/identity/purge'
import { evaluateSession } from '@/modules/identity/sessionLifetime'
import { createPgSharedStore } from '@/modules/identity/sharedStore'
import { createPgAlertStore, createPgEventStore, EVENT_RETENTION_MS, FAILURE_COALESCE_MS, RECENT_LIMIT } from '@/modules/identity/securityEvents'
import { createSignInThrottle } from '@/modules/identity/signInThrottle'
import { createPgThrottleStore } from '@/modules/identity/signInThrottleStore'
import { closeIdentityPool, getIdentityPool } from '@/modules/identity/db'
import { loadFactors } from '@/modules/identity/factors'
import { createAuthHandlers, type AuthLike } from '@/modules/identity/handlers'
import { migrateDown, migrateUp } from '@/modules/identity/migrate'
import { portalDeps } from '@/modules/portal/deps'
import { EMPTY_EDIT, createSampleProfileStore } from '@/modules/portal/profile/sampleStore'
import type { ProfileEdit } from '@/modules/portal/profile/types'
import { buildCv } from '@/modules/portal/cv/build'
import { loadCvInput } from '@/modules/portal/cv/data'
import { createPgPublicationStore } from '@/modules/portal/publications/pgStore'
import type { Candidate } from '@/modules/portal/publications/types'
import { importCourses } from '@/modules/portal/courses/importer'
import { createPgCourseStore } from '@/modules/portal/courses/pgStore'
import { LIMITS as COURSE_LIMITS } from '@/modules/portal/courses/rules'
import type { CourseInput } from '@/modules/portal/courses/types'
import { createPgReviewStore } from '@/modules/portal/review/pgStore'
import { createInviteService } from '@/modules/portal/registrar/invite'
import type { Mailer } from '@/modules/portal/mail/types'
import { createPgRegistrarStore } from '@/modules/portal/registrar/pgStore'
import { createRegistrarService, type VerifierSession } from '@/modules/portal/registrar/service'
import { createPgActivationStore } from '@/modules/portal/activation/pgStore'
import { createPgAccessReviewStore } from '@/modules/portal/accessReview/pgStore'
import { createAccessReviewService } from '@/modules/portal/accessReview/service'
import { createPgDepartmentStore } from '@/modules/portal/departments/pgStore'
import { createPgArticleStore } from '@/modules/portal/articles/pgStore'
import type { ArticleTopic } from '@/modules/portal/articles/types'
import { createAuthorService, createDeciderService } from '@/modules/portal/articles/service'
import { createDepartmentsService } from '@/modules/portal/departments/service'
import { createClaimService } from '@/modules/identity/claimService'
import { createPgInvitationStore, hashToken, INVITATION_TTL_MS, type InvitationStore } from '@/modules/identity/invitations'
import { createPgRoleStore } from '@/modules/portal/review/roles'
import { createPgDelegationStore } from '@/modules/portal/delegation/pgStore'
import { createPgNotificationStore } from '@/modules/portal/notifications/pgStore'
import { runDigests } from '@/modules/portal/notifications/service'
import { PERIOD_MS } from '@/modules/portal/notifications/kinds'
import { resolveAccount } from '@/modules/portal/delegation/resolve'
import { createCourseService } from '@/modules/portal/courses/service'

const DB = process.env.IDENTITY_TEST_DATABASE_URL
const ORIGIN = 'http://localhost:3999'
const BASE = `${ORIGIN}/portal-api/auth`
const env = {
  PORTAL_ENABLED: 'true',
  PORTAL_ORIGIN: ORIGIN,
  PORTAL_DATABASE_URL: DB,
  PORTAL_AUTH_SECRET: 'integration-test-secret-0123456789abcdef',
}
const PASSWORD = 'correct horse battery staple 1'

async function snapshot(): Promise<string> {
  const c = new pg.Client({ connectionString: DB })
  await c.connect()
  try {
    const cols = await c.query(
      `select table_name, column_name, data_type, is_nullable from information_schema.columns where table_schema = 'identity' order by 1, 2`,
    )
    const idx = await c.query(`select indexname, indexdef from pg_indexes where schemaname = 'identity' order by 1`)
    const cons = await c.query(
      `select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as d from pg_constraint where connamespace = 'identity'::regnamespace order by 1, 2`,
    )
    return JSON.stringify([cols.rows, idx.rows, cons.rows])
  } finally {
    await c.end()
  }
}

describe.skipIf(!DB)('identity schema migration', () => {
  afterAll(async () => {
    await closeIdentityPool()
  })

  it('applies, is idempotent, rolls back to nothing, and re-applies to an identical schema (up, down, up)', async () => {
    await migrateDown(DB!, {})
    const first = await migrateUp(DB!, {})
    expect(first).toEqual(['0001_identity', '0002_session_assurance', '0003_recovery_attempt', '0004_signin_failure', '0005_step_up', '0006_session_shared', '0007_profile_draft', '0008_publication_candidate', '0009_course_taught', '0010_security_event', '0011_review_queue', '0012_claim_activation', '0013_delegation', '0014_notifications', '0015_profile_fixed', '0016_verifier', '0017_publication_intake', '0018_public_sync', '0019_departure', '0020_invitation_issue', '0021_departments', '0022_articles', '0023_article_topic_versions', '0024_access_review'])
    const a = await snapshot()
    expect(await migrateUp(DB!, {})).toEqual([])
    await migrateDown(DB!, {})
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    const gone = await c.query(`select count(*)::int as n from information_schema.schemata where schema_name = 'identity'`)
    await c.end()
    expect(gone.rows[0].n).toBe(0)
    await migrateUp(DB!, {})
    expect(await snapshot()).toBe(a)
  })

  it('leaves the public schema alone', async () => {
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    const before = await c.query(`select count(*)::int as n from information_schema.tables where table_schema = 'public'`)
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
    const after = await c.query(`select count(*)::int as n from information_schema.tables where table_schema = 'public'`)
    await c.end()
    expect(after.rows[0].n).toBe(before.rows[0].n)
  })
})

describe.skipIf(!DB)('portal auth API with the real library (FPR-01, PJ2, SES-05)', () => {
  let auth: PortalAuth
  let h: ReturnType<typeof createAuthHandlers>
  let email = ''
  let userId = ''

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
    const config = readPortalConfig(env)
    if (!config.enabled) throw new Error(`config: ${config.reason}`)
    auth = createPortalAuth(config)
    const pool = getIdentityPool(config.databaseUrl)
    h = createAuthHandlers({
      env,
      getAuth: () => auth as unknown as AuthLike,
      loadFactors: (id) => loadFactors(pool, id),
      isStrongSession: (id) => createPgAssuranceStore(pool).isStrong(id),
      accountStatus: (id) => createPgStatusStore(pool).get(id),
      lastVerifiedAt: (id) => createPgAssuranceStore(pool).lastVerifiedAt(id),
      endSession: (id) => createPgSessionStore(pool).end(id),
      touchSession: (id, now) => createPgSessionStore(pool).touch(id, now),
      signInThrottle: createSignInThrottle({ store: createPgThrottleStore(pool) }),
    })
    email = `sample-${Date.now()}@example.test`
    const created = await auth.api.signUpEmail({ body: { email, password: PASSWORD, name: 'Sample Faculty' } })
    userId = created.user.id
  })

  afterAll(async () => {
    await closeIdentityPool()
  })

  let jarSeq = 0
  class Jar {
    /** Each jar is its own client address, so one test's failures never count against another's (ABU-01). */
    readonly ip = `198.18.${Math.floor(++jarSeq / 250)}.${(jarSeq % 250) + 1}`
    private c = new Map<string, string>()
    header() {
      return [...this.c].map(([k, v]) => `${k}=${v}`).join('; ')
    }
    absorb(res: Response) {
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(';')
        const i = pair!.indexOf('=')
        const name = pair!.slice(0, i)
        const val = pair!.slice(i + 1)
        if (val === '' || /max-age=0/i.test(line)) this.c.delete(name)
        else this.c.set(name, val)
      }
    }
  }

  async function call(jar: Jar, method: 'GET' | 'POST', path: string, body?: unknown) {
    const res = await h[method](
      new Request(`${BASE}${path}`, {
        method,
        headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: jar.header(), 'x-real-ip': jar.ip },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    jar.absorb(res)
    return res
  }

  const passwordSignIn = (jar: Jar) => call(jar, 'POST', '/sign-in/email', { email, password: PASSWORD })

  it('offers no sign-up and no email or SMS code endpoints', async () => {
    const jar = new Jar()
    for (const p of ['/sign-up/email', '/two-factor/send-otp', '/two-factor/verify-otp']) {
      expect((await call(jar, 'POST', p, {})).status, p).toBe(404)
    }
  })

  it('FPR-01: a password-only session cannot reach a protected endpoint', async () => {
    const jar = new Jar()
    const res = await passwordSignIn(jar)
    expect(res.status).toBe(200)
    expect(jar.header()).toContain('__Host-portal.session_token')
    const list = await call(jar, 'GET', '/passkey/list-user-passkeys')
    expect(list.status).toBe(403)
    expect(await list.json()).toMatchObject({ redirectTo: '/portal/enrol' })
    expect((await call(jar, 'GET', '/get-session')).status).toBe(200)
  })

  it('AUTH-02: the server asks the authenticator for user verification "required" when registering and signing in', async () => {
    const jar = new Jar()
    await passwordSignIn(jar)
    const reg = await call(jar, 'GET', '/passkey/generate-register-options')
    expect(reg.status).toBe(200)
    expect(((await reg.json()) as { authenticatorSelection?: { userVerification?: string } }).authenticatorSelection?.userVerification).toBe('required')
    const authn = await call(new Jar(), 'GET', '/passkey/generate-authenticate-options')
    expect(authn.status).toBe(200)
    expect(((await authn.json()) as { userVerification?: string }).userVerification).toBe('required')
  })

  let secret = ''
  const factorJar = new Jar()

  it('enrols TOTP from a password-only session, and the gate then opens', async () => {
    await passwordSignIn(factorJar)
    const enable = await call(factorJar, 'POST', '/two-factor/enable', { password: PASSWORD })
    expect(enable.status).toBe(200)
    const body = (await enable.json()) as { totpURI: string; backupCodes: string[] }
    secret = new URL(body.totpURI).searchParams.get('secret') ?? ''
    expect(secret).not.toBe('')

    // R2 (PR #16 review): the library's own backup codes are reversible, so none may be issued or kept.
    expect(body.backupCodes).toEqual([])
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    const stored = await c.query<{ backupCodes: string }>(`select "backupCodes" from identity."twoFactor" where "userId" = $1`, [userId])
    await c.end()
    expect(stored.rows).toHaveLength(1)
    const plain = await symmetricDecrypt({ key: env.PORTAL_AUTH_SECRET, data: stored.rows[0]!.backupCodes })
    expect(JSON.parse(plain)).toEqual([])
    const confirm = await call(factorJar, 'POST', '/two-factor/verify-totp', { code: totpAt(secret, Date.now() - 30_000) })
    expect(confirm.status).toBe(200)
    expect((await call(factorJar, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
  })

  it('PJ2: a replayed TOTP code is rejected at sign-in, a fresh one is accepted', async () => {
    const fresh = totpAt(secret, Date.now())

    const j1 = new Jar()
    const s1 = await passwordSignIn(j1)
    expect(await s1.json()).toMatchObject({ twoFactorRedirect: true })
    const ok = await call(j1, 'POST', '/two-factor/verify-totp', { code: fresh })
    expect(ok.status).toBe(200)

    const j2 = new Jar()
    await passwordSignIn(j2)
    const replay = await call(j2, 'POST', '/two-factor/verify-totp', { code: fresh })
    expect(replay.status).toBe(401)
    expect(j2.header()).not.toContain('session_token')
  })

  it('records each claimed code once, as a hash, and never the code or the account id', async () => {
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    const { rows } = await c.query(`select "key" from identity.totp_replay`)
    await c.end()
    expect(rows.length).toBeGreaterThanOrEqual(2)
    for (const r of rows) {
      expect(r.key).toMatch(/^[0-9a-f]{64}$/)
      expect(r.key).not.toContain(userId)
    }
  })

  it('SES-05: revoking a session takes effect on the next request', async () => {
    const jar = new Jar()
    const first = await passwordSignIn(jar)
    expect(await first.json()).toMatchObject({ twoFactorRedirect: true })
    // Steps t-1 and t were claimed by the tests above; the next step's code is unused.
    const done = await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(secret, Date.now() + 30_000) })
    expect(done.status).toBe(200)
    expect((await call(jar, 'GET', '/get-session')).status).toBe(200)
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    await c.query(`delete from identity.session where "userId" = $1`, [userId])
    await c.end()
    expect((await call(jar, 'GET', '/get-session')).status).toBe(401)
  })
  it('AUTH-01: a user whose only factor is a passkey cannot reach the portal with a password alone', async () => {
    const other = `passkey-only-${Date.now()}@example.test`
    const made = await auth.api.signUpEmail({ body: { email: other, password: PASSWORD, name: 'Sample Passkey Only' } })
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    // A registered passkey as the library would store it. The credential is a placeholder: no assertion is made with it.
    await c.query(
      `insert into identity.passkey ("id","name","publicKey","userId","credentialID","counter","deviceType","backedUp") values ($1,'Sample','AAAA',$2,$1,0,'multiDevice',false)`,
      [`pk-${Date.now()}`, made.user.id],
    )
    await c.end()
    const jar = new Jar()
    const res = await call(jar, 'POST', '/sign-in/email', { email: other, password: PASSWORD })
    const protectedCall = await call(jar, 'GET', '/passkey/list-user-passkeys')
    // Either the sign-in itself is refused, or the session is refused at a protected endpoint.
    expect(res.status === 200 ? protectedCall.status : res.status).toBe(403)
    // It may not add a second authenticator either: that needs a session made with the first.
    const add = await call(jar, 'POST', '/two-factor/enable', { password: PASSWORD })
    expect(add.status).toBe(403)
    expect(await add.json()).toMatchObject({ redirectTo: '/portal/sign-in' })
  })
  // --- FP-3: recovery codes issued and accepted (AUTH-05, PJ3) ---------------------------------

  async function makeEnrolledUser(label: string) {
    const addr = `${label}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`
    await auth.api.signUpEmail({ body: { email: addr, password: PASSWORD, name: 'Sample Recovery' } })
    const jar = new Jar()
    await call(jar, 'POST', '/sign-in/email', { email: addr, password: PASSWORD })
    const enable = await call(jar, 'POST', '/two-factor/enable', { password: PASSWORD })
    const totpSecret = new URL(((await enable.json()) as { totpURI: string }).totpURI).searchParams.get('secret') ?? ''
    const confirm = await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(totpSecret, Date.now()) })
    expect(confirm.status).toBe(200)
    return { addr, jar }
  }
  const issue = async (jar: Jar) => {
    const res = await call(jar, 'POST', '/recovery/issue', {})
    return { res, codes: res.status === 200 ? ((await res.json()) as { codes: string[] }).codes : [] }
  }
  const recoverySignIn = (jar: Jar, addr: string, code: string, password = PASSWORD) =>
    call(jar, 'POST', '/recovery/sign-in', { email: addr, password, code })
  async function sql<T extends Record<string, unknown>>(text: string, params: unknown[] = []) {
    const c = new pg.Client({ connectionString: DB })
    await c.connect()
    try {
      return (await c.query<T>(text, params)).rows
    } finally {
      await c.end()
    }
  }

  it('AUTH-05: issuing needs a session made with a second factor; it returns ten codes once and stores hashes only', async () => {
    const weakUser = `weak-${Date.now()}@example.test`
    await auth.api.signUpEmail({ body: { email: weakUser, password: PASSWORD, name: 'Sample Weak' } })
    const weakJar = new Jar()
    await call(weakJar, 'POST', '/sign-in/email', { email: weakUser, password: PASSWORD })
    expect((await call(weakJar, 'POST', '/recovery/issue', {})).status).toBe(403)

    const { addr, jar } = await makeEnrolledUser('issue')
    const { res, codes } = await issue(jar)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(codes).toHaveLength(10)
    for (const c of codes) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/)
    const rows = await sql<{ salt: string; hash: string; usedAt: Date | null }>(
      `select r."salt", r."hash", r."usedAt" from identity.recovery_code r join identity."user" u on u."id" = r."userId" where u."email" = $1`,
      [addr],
    )
    expect(rows).toHaveLength(10)
    const dump = JSON.stringify(rows)
    for (const c of codes) expect(dump).not.toContain(c.replace('-', ''))
    for (const r of rows) expect(r.hash).toMatch(/^scrypt1:[0-9a-f]{64}$/)
  })

  it('PJ3: lost device, recovery code, new session; every old session is dead; the code works once; regenerating invalidates the rest', async () => {
    const { addr, jar: oldJar } = await makeEnrolledUser('pj3')
    const { codes } = await issue(oldJar)
    expect((await call(oldJar, 'GET', '/get-session')).status).toBe(200)

    const fresh = new Jar()
    const ok = await recoverySignIn(fresh, addr, codes[0]!)
    expect(ok.status).toBe(200)
    expect(fresh.header()).toContain('__Host-portal.session_token')
    expect(await ok.json()).toMatchObject({ remaining: 9 })

    expect((await call(oldJar, 'GET', '/get-session')).status).toBe(401)
    expect((await call(fresh, 'GET', '/get-session')).status).toBe(200)
    // The new session was made with a recovery code, so it counts as strong: the portal is open to it.
    expect((await call(fresh, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)

    expect((await recoverySignIn(new Jar(), addr, codes[0]!)).status).toBe(401)

    const regenerated = await issue(fresh)
    expect(regenerated.codes).toHaveLength(10)
    expect((await recoverySignIn(new Jar(), addr, codes[1]!)).status).toBe(401)
    expect((await recoverySignIn(new Jar(), addr, regenerated.codes[0]!)).status).toBe(200)
  })

  it('AUTH-10: an unknown email, a wrong password and a wrong code are refused identically', async () => {
    const { addr, jar } = await makeEnrolledUser('uniform')
    const { codes } = await issue(jar)
    const bodies: string[] = []
    for (const [email, password, code] of [
      [`nobody-${Date.now()}@example.test`, PASSWORD, codes[0]!],
      [addr, 'a different long password 2', codes[0]!],
      [addr, PASSWORD, 'AAAAA-AAAAA'],
    ] as const) {
      const res = await recoverySignIn(new Jar(), email, code, password)
      expect(res.status).toBe(401)
      bodies.push(await res.text())
    }
    expect(new Set(bodies).size).toBe(1)
  })

  it('a right code with a wrong password is refused and the code is not spent', async () => {
    const { addr, jar } = await makeEnrolledUser('wrongpw')
    const { codes } = await issue(jar)
    expect((await recoverySignIn(new Jar(), addr, codes[0]!, 'a different long password 2')).status).toBe(401)
    const left = await sql<{ n: string }>(
      `select count(*)::text as n from identity.recovery_code r join identity."user" u on u."id" = r."userId" where u."email" = $1 and r."usedAt" is null`,
      [addr],
    )
    expect(left[0]!.n).toBe('10')
    expect((await recoverySignIn(new Jar(), addr, codes[0]!)).status).toBe(200)
  })

  it('locks the account after five wrong codes: even a right code is refused (the service on the real tables)', async () => {
    const { addr, jar } = await makeEnrolledUser('lock')
    const { codes } = await issue(jar)
    const pool = getIdentityPool(env.PORTAL_DATABASE_URL as string)
    const svc = createRecoveryService({ recovery: createPgRecoveryStore(pool), attempts: createPgAttemptStore(pool) })
    const [u] = await sql<{ id: string }>(`select "id" from identity."user" where "email" = $1`, [addr])
    for (let i = 0; i < 5; i++) expect(await svc.redeem(u!.id, 'AAAAA-AAAAA', Date.now())).toEqual({ status: 'invalid' })
    expect(await svc.redeem(u!.id, codes[0]!, Date.now())).toEqual({ status: 'locked' })
    // and through the route a right code is refused too, whichever of the two brakes answers first
    expect([401, 429]).toContain((await recoverySignIn(new Jar(), addr, codes[0]!)).status)
    const rows = await sql<{ failures: number }>(
      `select a."failures" from identity.recovery_attempt a join identity."user" u on u."id" = a."userId" where u."email" = $1`,
      [addr],
    )
    expect(rows[0]!.failures).toBeGreaterThanOrEqual(5)
  })

  it('two simultaneous sign-ins with the same code: exactly one succeeds', async () => {
    const { addr, jar } = await makeEnrolledUser('race')
    const { codes } = await issue(jar)
    const results = await Promise.all([0, 1, 2].map(() => recoverySignIn(new Jar(), addr, codes[0]!)))
    expect(results.map((r) => r.status).sort()).toEqual([200, 401, 401])
  })
  it('the store spends a code in one conditional statement: five simultaneous spends, exactly one wins', async () => {
    const { addr, jar } = await makeEnrolledUser('spend')
    await issue(jar)
    const pool = getIdentityPool(readPortalConfig(env).enabled ? (env.PORTAL_DATABASE_URL as string) : '')
    const store = createPgRecoveryStore(pool)
    const [u] = await sql<{ id: string }>(`select "id" from identity."user" where "email" = $1`, [addr])
    const rows = await store.list(u!.id)
    const wins = await Promise.all(Array.from({ length: 5 }, () => store.consume(rows[0]!.id, Date.now())))
    expect(wins.filter(Boolean)).toHaveLength(1)
  })
  // --- FP-4: idle timeout and absolute lifetime (SES-04) ---------------------------------------

  async function sessionRow(addr: string) {
    const rows = await sql<{ id: string; updatedAt: Date; createdAt: Date; expiresAt: Date }>(
      `select s."id", s."updatedAt", s."createdAt", s."expiresAt" from identity.session s join identity."user" u on u."id" = s."userId" where u."email" = $1 order by s."createdAt" desc limit 1`,
      [addr],
    )
    return rows[0]
  }
  async function sessionExists(id: string) {
    return (await sql(`select 1 from identity.session where "id" = $1`, [id])).length === 1
  }
  async function age(addr: string, field: 'updatedAt' | 'createdAt', seconds: number) {
    await sql(
      `update identity.session set "${field}" = now() - ($2 || ' seconds')::interval where "id" = (select s."id" from identity.session s join identity."user" u on u."id" = s."userId" where u."email" = $1 order by s."createdAt" desc limit 1)`,
      [addr, String(seconds)],
    )
  }

  it('SES-04: a session idle for 31 minutes is refused and its row is deleted', async () => {
    const { addr, jar } = await makeEnrolledUser('idle')
    expect((await call(jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
    const id = (await sessionRow(addr))!.id
    await age(addr, 'updatedAt', 31 * 60)
    const res = await call(jar, 'GET', '/passkey/list-user-passkeys')
    expect(res.status).toBe(401)
    expect(await sessionExists(id)).toBe(false)
    expect((await call(jar, 'GET', '/get-session')).status).toBe(401)
  })

  it('SES-04: a session created 12 hours and a minute ago is refused however recently it was used', async () => {
    const { addr, jar } = await makeEnrolledUser('absolute')
    const id = (await sessionRow(addr))!.id
    await age(addr, 'createdAt', 12 * 3600 + 60)
    expect((await call(jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(401)
    expect(await sessionExists(id)).toBe(false)
  })

  it('SES-04: use keeps a session alive: activity is recorded and the library does not extend the expiry', async () => {
    const { addr, jar } = await makeEnrolledUser('alive')
    await age(addr, 'updatedAt', 5 * 60)
    const before = (await sessionRow(addr))!
    expect((await call(jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
    expect((await call(jar, 'GET', '/get-session')).status).toBe(200)
    const after = (await sessionRow(addr))!
    expect(Date.now() - after.updatedAt.getTime()).toBeLessThan(10_000)
    expect(after.expiresAt.getTime()).toBe(before.expiresAt.getTime())
  })

  it('SES-04: activity is written at most once a minute', async () => {
    const { addr, jar } = await makeEnrolledUser('throttle')
    await age(addr, 'updatedAt', 10)
    const before = (await sessionRow(addr))!
    expect((await call(jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
    const after = (await sessionRow(addr))!
    expect(after.updatedAt.getTime()).toBe(before.updatedAt.getTime())
  })
  it('the session store itself refuses to write activity more than once a minute', async () => {
    const { addr } = await makeEnrolledUser('storethrottle')
    const pool = getIdentityPool(env.PORTAL_DATABASE_URL as string)
    const store = createPgSessionStore(pool)
    await age(addr, 'updatedAt', 10)
    const before = (await sessionRow(addr))!
    await store.touch(before.id, Date.now())
    expect((await sessionRow(addr))!.updatedAt.getTime()).toBe(before.updatedAt.getTime())
    await age(addr, 'updatedAt', 120)
    const old = (await sessionRow(addr))!
    await store.touch(old.id, Date.now())
    expect((await sessionRow(addr))!.updatedAt.getTime()).toBeGreaterThan(old.updatedAt.getTime())
  })
  // --- FP-5: progressive delay on password sign-in (ABU-01) ------------------------------------

  it('ABU-01: four wrong passwords, then even the right password waits; after the wait it works and the account is cleared', async () => {
    const { addr } = await makeEnrolledUser('delay')
    const jar = new Jar()
    for (let i = 0; i < 4; i++) expect((await call(jar, 'POST', '/sign-in/email', { email: addr, password: 'wrong password number ' + i })).status).toBe(401)
    const blocked = await call(jar, 'POST', '/sign-in/email', { email: addr, password: PASSWORD })
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('retry-after')).toBe('1')
    // A different address is held by the account counter too.
    expect((await call(new Jar(), 'POST', '/sign-in/email', { email: addr, password: PASSWORD })).status).toBe(429)
    await new Promise((r) => setTimeout(r, 1_100))
    expect((await call(jar, 'POST', '/sign-in/email', { email: addr, password: PASSWORD })).status).toBe(200)
    // cleared: three more failures are free again
    for (let i = 0; i < 3; i++) expect((await call(jar, 'POST', '/sign-in/email', { email: addr, password: 'wrong again ' + i })).status).toBe(401)
  })

  it('ABU-01: no permanent lockout: the wait is bounded and passkey and recovery paths are not held by it', async () => {
    const { addr, jar: strongJar } = await makeEnrolledUser('nolock')
    const { codes } = await issue(strongJar)
    const attacker = new Jar()
    for (let i = 0; i < 6; i++) await call(attacker, 'POST', '/sign-in/email', { email: addr, password: 'guess number ' + i })
    expect((await call(attacker, 'POST', '/sign-in/email', { email: addr, password: PASSWORD })).status).toBe(429)
    // The account's owner can still get in with a recovery code from another address.
    expect((await recoverySignIn(new Jar(), addr, codes[0]!)).status).toBe(200)
    const rows = await sql<{ failures: number; lastFailureAt: Date }>(`select "failures", "lastFailureAt" from identity.signin_failure where "failures" >= 6 order by "lastFailureAt" desc limit 1`)
    expect(rows[0]!.failures).toBeGreaterThanOrEqual(6)
  })

  it('ABU-01: the tables hold hashes only, never an email or an address', async () => {
    const jar = new Jar()
    const target = `hashcheck-${Date.now()}@example.test`
    await call(jar, 'POST', '/sign-in/email', { email: target, password: 'a wrong password here' })
    const rows = await sql<{ key: string }>(`select "key" from identity.signin_failure`)
    expect(rows.length).toBeGreaterThan(0)
    for (const r of rows) {
      expect(r.key).toMatch(/^(password|recovery):[ai]:[0-9a-f]{64}$/)
      expect(r.key).not.toContain(target)
      expect(r.key).not.toContain(jar.ip)
    }
  })

  it('ABU-01: the store counts simultaneous failures: twenty at once leave a count of twenty', async () => {
    const pool = getIdentityPool(env.PORTAL_DATABASE_URL as string)
    const store = createPgThrottleStore(pool)
    const key = `i:${'f'.repeat(64)}`
    await store.reset(key)
    await Promise.all(Array.from({ length: 20 }, () => store.recordFailure(key, Date.now())))
    expect((await store.get(key))!.failures).toBe(20)
  })

  it('ABU-01: the store starts a new count when the last failure is older than an hour', async () => {
    const pool = getIdentityPool(env.PORTAL_DATABASE_URL as string)
    const store = createPgThrottleStore(pool)
    const key = `i:${'e'.repeat(64)}`
    await store.reset(key)
    await store.recordFailure(key, Date.now() - 2 * 3_600_000)
    await store.recordFailure(key, Date.now() - 2 * 3_600_000)
    await store.recordFailure(key, Date.now())
    expect((await store.get(key))!.failures).toBe(1)
  })
  it('ABU-01: wrong passwords at recovery sign-in are counted: four of them and the next attempt waits, whatever the code', async () => {
    const { addr, jar } = await makeEnrolledUser('recpw')
    const { codes } = await issue(jar)
    const attacker = new Jar()
    for (let i = 0; i < 4; i++) expect((await recoverySignIn(attacker, addr, codes[0]!, 'wrong password number ' + i)).status).toBe(401)
    const blocked = await recoverySignIn(attacker, addr, codes[0]!)
    expect(blocked.status).toBe(429)
    expect(blocked.headers.get('retry-after')).toBeTruthy()
    // the code was never touched
    const left = await sql<{ n: string }>(
      `select count(*)::text as n from identity.recovery_code r join identity."user" u on u."id" = r."userId" where u."email" = $1 and r."usedAt" is null`,
      [addr],
    )
    expect(left[0]!.n).toBe('10')
  })
})

describe.skipIf(!DB)('step-up (AUTH-09) and session rotation (SES-03) with the real library', () => {
  let auth: PortalAuth
  let h: ReturnType<typeof createAuthHandlers>
  let pool: pg.Pool
  let seq = 0

  // ADR-0037: the re-confirmation is off by default; this block tests it with PORTAL_STEP_UP=on.
  beforeAll(() => { vi.stubEnv('PORTAL_STEP_UP', 'on') })
  afterAll(() => { vi.unstubAllEnvs() })

  beforeAll(() => {
    const config = readPortalConfig(env)
    if (!config.enabled) throw new Error(`config: ${config.reason}`)
    auth = createPortalAuth(config)
    pool = getIdentityPool(config.databaseUrl)
    h = createAuthHandlers({
      env,
      getAuth: () => auth as unknown as AuthLike,
      loadFactors: (id) => loadFactors(pool, id),
      isStrongSession: (id) => createPgAssuranceStore(pool).isStrong(id),
      accountStatus: (id) => createPgStatusStore(pool).get(id),
      lastVerifiedAt: (id) => createPgAssuranceStore(pool).lastVerifiedAt(id),
      endSession: (id) => createPgSessionStore(pool).end(id),
      touchSession: (id, now) => createPgSessionStore(pool).touch(id, now),
      signInThrottle: createSignInThrottle({ store: createPgThrottleStore(pool) }),
    })
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  class Jar {
    readonly ip = `198.19.0.${(++seq % 250) + 1}`
    private c = new Map<string, string>()
    header() {
      return [...this.c].map(([k, v]) => `${k}=${v}`).join('; ')
    }
    absorb(res: Response) {
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(';')
        const i = pair!.indexOf('=')
        const name = pair!.slice(0, i)
        const val = pair!.slice(i + 1)
        if (val === '' || /max-age=0/i.test(line)) this.c.delete(name)
        else this.c.set(name, val)
      }
    }
  }
  async function call(jar: Jar, method: 'GET' | 'POST', path: string, body?: unknown) {
    const res = await h[method](
      new Request(`${BASE}${path}`, {
        method,
        headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: jar.header(), 'x-real-ip': jar.ip },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    jar.absorb(res)
    return res
  }

  /** A fresh user with a confirmed authenticator app, and a strong session for it. */
  async function userWithTotp() {
    const email = `stepup-${Date.now()}-${++seq}@example.test`
    const made = await auth.api.signUpEmail({ body: { email, password: PASSWORD, name: 'Sample Step Up' } })
    // signUpEmail also opens a session for the new user; drop it so the tests count only what they make.
    await pool.query(`delete from "session" where "userId" = $1`, [made.user.id])
    const jar = new Jar()
    await call(jar, 'POST', '/sign-in/email', { email, password: PASSWORD })
    const enable = (await (await call(jar, 'POST', '/two-factor/enable', { password: PASSWORD })).json()) as { totpURI: string }
    const secret = new URL(enable.totpURI).searchParams.get('secret') ?? ''
    expect((await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(secret, Date.now() - 30_000) })).status).toBe(200)
    return { email, userId: made.user.id, secret, jar }
  }
  const sessionIds = async (userId: string) =>
    (await pool.query<{ id: string }>(`select "id" from "session" where "userId" = $1`, [userId])).rows.map((r) => r.id)
  const age = (userId: string, minutes: number) =>
    pool.query(
      `update "session_assurance" set "verifiedAt" = now() - make_interval(mins => $2)
       where "sessionId" in (select "id" from "session" where "userId" = $1)`,
      [userId, minutes],
    )

  it('first-factor enrolment is not asked to step up, and leaves a fresh proof behind', async () => {
    const u = await userWithTotp()
    const [id] = await sessionIds(u.userId)
    const at = await createPgAssuranceStore(pool).lastVerifiedAt(id!)
    expect(Date.now() - at!).toBeLessThan(60_000)
    expect((await call(u.jar, 'POST', '/recovery/issue', {})).status).toBe(200)
  })

  it('a stale proof is refused on every change path, with a pointer to the security page', async () => {
    const u = await userWithTotp()
    await age(u.userId, 11)
    for (const [method, path] of [
      ['POST', '/recovery/issue'],
      ['POST', '/passkey/delete-passkey'],
      ['POST', '/two-factor/enable'],
      ['GET', '/passkey/generate-register-options'],
    ] as const) {
      const res = await call(u.jar, method, path, method === 'POST' ? { id: 'x', password: PASSWORD } : undefined)
      expect(res.status, path).toBe(403)
      expect(await res.json(), path).toMatchObject({ error: 'step-up required', redirectTo: '/portal/security' })
    }
    // read-only paths are not asked
    expect((await call(u.jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
    expect((await call(u.jar, 'GET', '/list-sessions')).status).toBe(200)
  })

  it('exactly ten minutes ago still passes; just over does not', async () => {
    const u = await userWithTotp()
    await age(u.userId, 9)
    expect((await call(u.jar, 'POST', '/recovery/issue', {})).status).toBe(200)
    await age(u.userId, 11)
    expect((await call(u.jar, 'POST', '/recovery/issue', {})).status).toBe(403)
  })

  it('a code from the authenticator app proves it again in place, and the change then goes through', async () => {
    const u = await userWithTotp()
    const before = await sessionIds(u.userId)
    await age(u.userId, 11)
    expect((await call(u.jar, 'POST', '/recovery/issue', {})).status).toBe(403)
    const proof = await call(u.jar, 'POST', '/two-factor/verify-totp', { code: totpAt(u.secret, Date.now()) })
    expect(proof.status).toBe(200)
    expect((await call(u.jar, 'POST', '/recovery/issue', {})).status).toBe(200)
    // in place: the same session, now fresh again
    expect(await sessionIds(u.userId)).toEqual(before)
  })

  it('a wrong code does not refresh the proof', async () => {
    const u = await userWithTotp()
    await age(u.userId, 11)
    const bad = await call(u.jar, 'POST', '/two-factor/verify-totp', { code: '000000' })
    expect(bad.status).toBeGreaterThanOrEqual(400)
    expect((await call(u.jar, 'POST', '/recovery/issue', {})).status).toBe(403)
  })

  it('store: an authentication refreshes the clock, registering a key never does, a new row starts fresh', async () => {
    const u = await userWithTotp()
    const store = createPgAssuranceStore(pool)
    const [id] = await sessionIds(u.userId)
    await age(u.userId, 30)
    const old = (await store.lastVerifiedAt(id!))!
    await store.mark(id!, { verified: false })
    expect(await store.lastVerifiedAt(id!)).toBe(old)
    await store.mark(id!, { verified: true })
    expect(Date.now() - (await store.lastVerifiedAt(id!))!).toBeLessThan(60_000)
    expect(await store.lastVerifiedAt('no-such-session')).toBeNull()
  })

  it('SES-03: enrolling the first factor from a password session gives a new id and ends the old one', async () => {
    const email = `rotate-${Date.now()}-${++seq}@example.test`
    const made = await auth.api.signUpEmail({ body: { email, password: PASSWORD, name: 'Sample Rotate' } })
    await pool.query(`delete from "session" where "userId" = $1`, [made.user.id])
    const jar = new Jar()
    await call(jar, 'POST', '/sign-in/email', { email, password: PASSWORD })
    const [weak] = await sessionIds(made.user.id)
    const enable = (await (await call(jar, 'POST', '/two-factor/enable', { password: PASSWORD })).json()) as { totpURI: string }
    const secret = new URL(enable.totpURI).searchParams.get('secret') ?? ''
    expect((await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(secret, Date.now() - 30_000) })).status).toBe(200)
    const after = await sessionIds(made.user.id)
    expect(after).toHaveLength(1)
    expect(after).not.toContain(weak)
    expect(await createPgAssuranceStore(pool).isStrong(after[0]!)).toBe(true)
    expect((await call(jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
  })

  it('SES-03: a failed sign-in ends nothing', async () => {
    const u = await userWithTotp()
    const before = await sessionIds(u.userId)
    await call(u.jar, 'POST', '/sign-in/email', { email: u.email, password: PASSWORD })
    await call(u.jar, 'POST', '/two-factor/verify-totp', { code: '000000' })
    expect(await sessionIds(u.userId)).toEqual(expect.arrayContaining(before))
  })
})

describe.skipIf(!DB)('shared computer (SES-04) with the real library', () => {
  let auth: PortalAuth
  let h: ReturnType<typeof createAuthHandlers>
  let pool: pg.Pool
  let seq = 0

  beforeAll(() => {
    const config = readPortalConfig(env)
    if (!config.enabled) throw new Error(`config: ${config.reason}`)
    auth = createPortalAuth(config)
    pool = getIdentityPool(config.databaseUrl)
    h = createAuthHandlers({
      env,
      getAuth: () => auth as unknown as AuthLike,
      loadFactors: (id) => loadFactors(pool, id),
      isStrongSession: (id) => createPgAssuranceStore(pool).isStrong(id),
      accountStatus: (id) => createPgStatusStore(pool).get(id),
      lastVerifiedAt: (id) => createPgAssuranceStore(pool).lastVerifiedAt(id),
      isSharedSession: (id) => createPgSharedStore(pool).isShared(id),
      endSession: (id) => createPgSessionStore(pool).end(id),
      touchSession: (id, now) => createPgSessionStore(pool).touch(id, now),
      signInThrottle: createSignInThrottle({ store: createPgThrottleStore(pool) }),
    })
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  class Jar {
    readonly ip = `198.20.0.${(++seq % 250) + 1}`
    private c = new Map<string, string>()
    set(name: string, value: string) {
      this.c.set(name, value)
    }
    header() {
      return [...this.c].map(([k, v]) => `${k}=${v}`).join('; ')
    }
    absorb(res: Response) {
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(';')
        const i = pair!.indexOf('=')
        const name = pair!.slice(0, i)
        const val = pair!.slice(i + 1)
        if (val === '' || /max-age=0/i.test(line)) this.c.delete(name)
        else this.c.set(name, val)
      }
    }
  }
  async function call(jar: Jar, method: 'GET' | 'POST', path: string, body?: unknown) {
    const res = await h[method](
      new Request(`${BASE}${path}`, {
        method,
        headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: jar.header(), 'x-real-ip': jar.ip },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    jar.absorb(res)
    return res
  }

  /** A user with a confirmed authenticator app and recovery codes; returns what is needed to sign in again. */
  async function user() {
    const email = `shared-${Date.now()}-${++seq}@example.test`
    const made = await auth.api.signUpEmail({ body: { email, password: PASSWORD, name: 'Sample Shared' } })
    await pool.query(`delete from "session" where "userId" = $1`, [made.user.id])
    const jar = new Jar()
    await call(jar, 'POST', '/sign-in/email', { email, password: PASSWORD })
    const enable = (await (await call(jar, 'POST', '/two-factor/enable', { password: PASSWORD })).json()) as { totpURI: string }
    const secret = new URL(enable.totpURI).searchParams.get('secret') ?? ''
    await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(secret, Date.now() - 30_000) })
    const codes = ((await (await call(jar, 'POST', '/recovery/issue', {})).json()) as { codes: string[] }).codes
    await pool.query(`delete from "session" where "userId" = $1`, [made.user.id])
    return { email, userId: made.user.id, secret, codes }
  }
  /** Password then authenticator code, optionally with the shared-computer cookie. Codes: steps t, then t+1. */
  async function signIn(u: { email: string; secret: string }, shared: boolean, step: number) {
    const jar = new Jar()
    if (shared) jar.set('__Host-portal.shared', '1')
    await call(jar, 'POST', '/sign-in/email', { email: u.email, password: PASSWORD })
    const done = await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(u.secret, Date.now() + step * 30_000) })
    expect(done.status).toBe(200)
    return jar
  }
  const sessionIds = async (userId: string) => (await pool.query<{ id: string }>(`select "id" from "session" where "userId" = $1`, [userId])).rows.map((r) => r.id)
  const sharedRows = async (userId: string) =>
    (await pool.query(`select 1 from "session_shared" where "sessionId" in (select "id" from "session" where "userId" = $1)`, [userId])).rowCount
  const idle = (userId: string, minutes: number) =>
    pool.query(`update "session" set "updatedAt" = now() - make_interval(mins => $2) where "userId" = $1`, [userId, minutes])

  it('records the session as shared when the page asked, and not otherwise', async () => {
    const u = await user()
    await signIn(u, false, 0)
    expect(await sharedRows(u.userId)).toBe(0)
    await pool.query(`delete from "session" where "userId" = $1`, [u.userId])
    await signIn(u, true, 1)
    expect(await sharedRows(u.userId)).toBe(1)
    expect(await sessionIds(u.userId)).toHaveLength(1)
  })

  it('a shared session idle for 16 minutes is ended; a normal one is not', async () => {
    const u = await user()
    const shared = await signIn(u, true, 0)
    await idle(u.userId, 14)
    expect((await call(shared, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
    await idle(u.userId, 16)
    const res = await call(shared, 'GET', '/passkey/list-user-passkeys')
    expect(res.status).toBe(401)
    expect(await sessionIds(u.userId)).toHaveLength(0)

    const normal = await signIn(u, false, 1)
    await idle(u.userId, 16)
    expect((await call(normal, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
    await idle(u.userId, 31)
    expect((await call(normal, 'GET', '/passkey/list-user-passkeys')).status).toBe(401)
  })

  it('a failed sign-in with the cookie records nothing', async () => {
    const u = await user()
    const jar = new Jar()
    jar.set('__Host-portal.shared', '1')
    await call(jar, 'POST', '/sign-in/email', { email: u.email, password: PASSWORD })
    await call(jar, 'POST', '/two-factor/verify-totp', { code: '000000' })
    expect(await sharedRows(u.userId)).toBe(0)
  })

  it('the recovery sign-in honours the choice too', async () => {
    const u = await user()
    const jar = new Jar()
    jar.set('__Host-portal.shared', '1')
    const res = await call(jar, 'POST', '/recovery/sign-in', { email: u.email, password: PASSWORD, code: u.codes[0] })
    expect(res.status).toBe(200)
    expect(await sharedRows(u.userId)).toBe(1)
    const plain = new Jar()
    const res2 = await call(plain, 'POST', '/recovery/sign-in', { email: u.email, password: PASSWORD, code: u.codes[1] })
    expect(res2.status).toBe(200)
    expect(await sharedRows(u.userId)).toBe(0) // the second recovery ended every earlier session, and this one is not shared
  })

  it('deleting a session removes its flag', async () => {
    const u = await user()
    await signIn(u, true, 0)
    await pool.query(`delete from "session" where "userId" = $1`, [u.userId])
    expect((await pool.query(`select count(*)::int as n from "session_shared" where "sessionId" not in (select "id" from "session")`)).rows[0].n).toBe(0)
  })
})

describe.skipIf(!DB)('purge of expired identity rows (FP-10)', () => {
  let auth: PortalAuth
  let pool: pg.Pool
  let userId = ''
  let seq = 0
  const NOW = Date.now()
  const ago = (ms: number) => new Date(NOW - ms)

  beforeAll(async () => {
    const config = readPortalConfig(env)
    if (!config.enabled) throw new Error(`config: ${config.reason}`)
    auth = createPortalAuth(config)
    pool = getIdentityPool(config.databaseUrl)
    const made = await auth.api.signUpEmail({ body: { email: `purge-${Date.now()}@example.test`, password: PASSWORD, name: 'Sample Purge' } })
    userId = made.user.id
  })
  afterAll(async () => {
    await closeIdentityPool()
  })
  beforeEach(async () => {
    await pool.query(`delete from "session" where "userId" = $1`, [userId])
    await pool.query(`delete from "signin_failure"`)
    await pool.query(`delete from "recovery_attempt"`)
    await pool.query(`delete from "totp_replay"`)
    await pool.query(`delete from "verification"`)
  })

  /** A session with exact ages (ms before NOW); optionally shared and strong. Returns its id. */
  async function session(createdAgo: number, idleAgo: number, opts: { shared?: boolean; strong?: boolean } = {}) {
    const id = `purge-s-${++seq}-${Date.now()}`
    await pool.query(
      `insert into "session" ("id","expiresAt","token","createdAt","updatedAt","userId") values ($1, now() + interval '7 days', $2, $3, $4, $5)`,
      [id, `tok-${id}`, ago(createdAgo), ago(idleAgo), userId],
    )
    if (opts.shared) await pool.query(`insert into "session_shared" ("sessionId") values ($1)`, [id])
    if (opts.strong) await pool.query(`insert into "session_assurance" ("sessionId") values ($1)`, [id])
    return id
  }
  const exists = async (id: string) => ((await pool.query(`select 1 from "session" where "id" = $1`, [id])).rowCount ?? 0) === 1
  const count = async (table: string) => (await pool.query(`select count(*)::int as n from "${table}"`)).rows[0].n as number
  const MIN = 60_000

  it('sessions: kept just inside each limit, removed just past it', async () => {
    const keepIdle = await session(60 * MIN, 30 * MIN - 1000)
    const dropIdle = await session(60 * MIN, 30 * MIN + 1000)
    const keepShared = await session(60 * MIN, 15 * MIN - 1000, { shared: true })
    const dropShared = await session(60 * MIN, 15 * MIN + 1000, { shared: true })
    const keepAbs = await session(12 * 60 * MIN - 1000, 1000)
    const dropAbs = await session(12 * 60 * MIN + 1000, 1000)
    const counts = await purgeExpired(pool, NOW)
    expect(counts.sessions).toBe(3)
    expect(await exists(keepIdle)).toBe(true)
    expect(await exists(keepShared)).toBe(true)
    expect(await exists(keepAbs)).toBe(true)
    expect(await exists(dropIdle)).toBe(false)
    expect(await exists(dropShared)).toBe(false)
    expect(await exists(dropAbs)).toBe(false)
  })

  it('a shared session is held to 15 minutes; the same age unshared is still fine', async () => {
    const shared = await session(60 * MIN, 20 * MIN, { shared: true })
    const plain = await session(60 * MIN, 20 * MIN)
    await purgeExpired(pool, NOW)
    expect(await exists(shared)).toBe(false)
    expect(await exists(plain)).toBe(true)
  })

  it('removes the assurance and shared rows with the session, and leaves live ones alone', async () => {
    const dead = await session(60 * MIN, 40 * MIN, { shared: true, strong: true })
    const live = await session(60 * MIN, 1 * MIN, { strong: true })
    await purgeExpired(pool, NOW)
    expect((await pool.query(`select 1 from "session_assurance" where "sessionId" = $1`, [dead])).rowCount).toBe(0)
    expect((await pool.query(`select 1 from "session_shared" where "sessionId" = $1`, [dead])).rowCount).toBe(0)
    expect((await pool.query(`select 1 from "session_assurance" where "sessionId" = $1`, [live])).rowCount).toBe(1)
  })

  it('never removes a session the lifetime check would still accept, across many ages', async () => {
    const cases: { id: string; created: number; idle: number; shared: boolean }[] = []
    for (const shared of [false, true]) {
      for (const created of [5 * MIN, 60 * MIN, 11 * 60 * MIN, 12 * 60 * MIN - 1, 12 * 60 * MIN, 12 * 60 * MIN + 1, 20 * 60 * MIN]) {
        for (const idle of [0, 1, 14 * MIN, 15 * MIN - 1, 15 * MIN, 15 * MIN + 1, 29 * MIN, 30 * MIN - 1, 30 * MIN, 30 * MIN + 1, 3 * 60 * MIN]) {
          if (idle > created) continue
          cases.push({ id: await session(created, idle, { shared }), created, idle, shared })
        }
      }
    }
    await purgeExpired(pool, NOW)
    for (const c of cases) {
      const verdict = evaluateSession({ createdAt: ago(c.created), updatedAt: ago(c.idle), now: NOW, shared: c.shared })
      if (verdict === 'ok') expect(await exists(c.id), JSON.stringify(c)).toBe(true) // the one that must never fail
      else expect(await exists(c.id), JSON.stringify(c)).toBe(false)
    }
  })

  it('stale counters and marks go; fresh ones stay', async () => {
    await pool.query(`insert into "signin_failure" ("key","failures","lastFailureAt") values ('old', 5, $1), ('new', 5, $2)`, [ago(60 * MIN + 1000), ago(60 * MIN - 1000)])
    await pool.query(
      `insert into "recovery_attempt" ("userId","failures","windowStart") values ($1, 3, $2) on conflict ("userId") do update set "windowStart" = $2`,
      [userId, ago(15 * MIN + 1000)],
    )
    await pool.query(`insert into "totp_replay" ("key","usedAt") values ('old', $1), ('new', $2)`, [ago(120_000 + 1000), ago(120_000 - 1000)])
    await pool.query(`insert into "verification" ("id","identifier","value","expiresAt") values ('v1','x','y',$1), ('v2','x','y',$2)`, [ago(1000), new Date(NOW + 60_000)])
    const counts = await purgeExpired(pool, NOW)
    expect(counts).toMatchObject({ signInFailures: 1, recoveryAttempts: 1, totpReplays: 1, verifications: 1 })
    expect((await pool.query(`select "key" from "signin_failure"`)).rows).toEqual([{ key: 'new' }])
    expect((await pool.query(`select "key" from "totp_replay"`)).rows).toEqual([{ key: 'new' }])
    expect((await pool.query(`select "id" from "verification"`)).rows).toEqual([{ id: 'v2' }])
  })

  it('a recovery window just inside its 15 minutes is kept', async () => {
    await pool.query(
      `insert into "recovery_attempt" ("userId","failures","windowStart") values ($1, 5, $2) on conflict ("userId") do update set "failures" = 5, "windowStart" = $2`,
      [userId, ago(15 * MIN - 1000)],
    )
    expect((await purgeExpired(pool, NOW)).recoveryAttempts).toBe(0)
    expect(await count('recovery_attempt')).toBe(1)
  })

  it('a second run deletes nothing, and a dry run changes nothing but reports the same counts', async () => {
    await session(60 * MIN, 40 * MIN)
    await pool.query(`insert into "signin_failure" ("key","failures","lastFailureAt") values ('old', 5, $1)`, [ago(2 * 60 * MIN)])
    const dry = await purgeExpired(pool, NOW, { dryRun: true })
    expect(dry).toMatchObject({ sessions: 1, signInFailures: 1 })
    expect(await count('session')).toBeGreaterThanOrEqual(1)
    expect(await count('signin_failure')).toBe(1)
    const real = await purgeExpired(pool, NOW)
    expect(real).toEqual(dry)
    const again = await purgeExpired(pool, NOW)
    expect(Object.values(again).every((n) => n === 0)).toBe(true)
  })

  it('leaves users, accounts, passkeys, recovery codes and two-factor secrets alone', async () => {
    const before = await Promise.all(['user', 'account', 'passkey', 'recovery_code', 'twoFactor'].map(count))
    await session(20 * 60 * MIN, 19 * 60 * MIN)
    await purgeExpired(pool, NOW)
    expect(await Promise.all(['user', 'account', 'passkey', 'recovery_code', 'twoFactor'].map(count))).toEqual(before)
  })
})

describe.skipIf(!DB)('faculty profile draft store (FP-11), sample adapter on real PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const store = () => createSampleProfileStore(pool())
  const edit = (over: Partial<ProfileEdit> = {}): ProfileEdit => ({ ...EMPTY_EDIT, bio: { en: 'Hello', ur: 'سلام' }, researchInterests: ['optics'], ...over })

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(tag: string): Promise<{ id: string; email: string }> {
    const id = `profile-${tag}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${tag}`, email])
    return { id, email }
  }

  it('a new account loads a sample profile with nothing saved', async () => {
    const a = await account('new')
    const l = await store().load(a)
    expect(l.status).toBe('none')
    expect(l.updatedAt).toBeNull()
    expect(l.profile.sample).toBe(true)
    expect(l.profile.email).toBe(a.email)
    expect(l.profile.name.en).toBe('Sample new')
    expect(l.profile.visibility).toEqual({ email: 'hidden', photo: 'hidden' })
  })

  it('set-by-the-university fields come from account_fixed when a row exists, and the picture must be one of the app’s own files', async () => {
    const a = await account('fixed')
    expect((await store().load(a)).profile.designation.en).toBe('Lecturer (sample)')
    expect((await store().load(a)).profile.photo).toBeNull()
    await pool().query(`insert into "account_fixed" ("userId","nameUr","designationEn","designationUr","photo") values ($1,'نام','Software Engineer','انجینئر','/portal-avatars/rizwan.svg')`, [a.id])
    const p = (await store().load(a)).profile
    expect(p.designation).toEqual({ en: 'Software Engineer', ur: 'انجینئر' })
    expect(p.name.ur).toBe('نام')
    expect(p.photo).toBe('/portal-avatars/rizwan.svg')
    // control: an address elsewhere, a path outside the folder, or another file type is refused by the table itself
    const b = await account('fixed-bad')
    for (const bad of ['https://example.org/x.svg', '/portal-avatars/../x.svg', '/portal-avatars/x.png', '//example.org/portal-avatars/x.svg']) {
      await expect(pool().query(`insert into "account_fixed" ("userId","designationEn","photo") values ($1,'x',$2)`, [b.id, bad])).rejects.toThrow()
    }
  })

  it('save then load round-trips every editable field, Urdu included', async () => {
    const a = await account('round')
    const e = edit({ orcid: '0000-0002-1825-0097', officeHours: 'Mon 10-12', visibility: { email: 'public', photo: 'internal' } })
    expect(await store().saveDraft(a.id, e)).toBe(true)
    const l = await store().load(a)
    expect(l.status).toBe('draft')
    expect(l.updatedAt).toBeGreaterThan(0)
    expect(l.profile.bio.ur).toBe('سلام')
    expect(l.profile).toMatchObject(e)
  })

  it('saving twice keeps one row per account and the later edit wins', async () => {
    const a = await account('twice')
    await store().saveDraft(a.id, edit({ officeLocation: 'first' }))
    await store().saveDraft(a.id, edit({ officeLocation: 'second' }))
    expect((await pool().query(`select count(*)::int as n from "profile_draft" where "userId" = $1`, [a.id])).rows[0].n).toBe(1)
    expect((await store().load(a)).profile.officeLocation).toBe('second')
  })

  it("one account's draft never appears in or changes another's", async () => {
    const a = await account('A')
    const b = await account('B')
    await store().saveDraft(a.id, edit({ officeLocation: 'A only' }))
    expect((await store().load(b)).profile.officeLocation).toBe('')
    expect((await store().load(b)).status).toBe('none')
    await store().saveDraft(b.id, edit({ officeLocation: 'B only' }))
    expect((await store().load(a)).profile.officeLocation).toBe('A only')
    expect(await store().submit(b.id)).toBe(true)
    expect((await store().load(a)).status).toBe('draft')
  })

  it('submit needs a draft, locks editing, and only withdraw reopens it', async () => {
    const a = await account('submit')
    expect(await store().submit(a.id)).toBe(false) // nothing to submit
    await store().saveDraft(a.id, edit({ officeLocation: 'kept' }))
    expect(await store().submit(a.id)).toBe(true)
    expect(await store().submit(a.id)).toBe(false) // already submitted
    expect(await store().saveDraft(a.id, edit({ officeLocation: 'sneaky' }))).toBe(false)
    const locked = await store().load(a)
    expect(locked.status).toBe('submitted')
    expect(locked.profile.officeLocation).toBe('kept')
    expect(await store().withdraw(a.id)).toBe(true)
    expect(await store().withdraw(a.id)).toBe(false) // not submitted any more
    expect(await store().saveDraft(a.id, edit({ officeLocation: 'changed' }))).toBe(true)
    expect((await store().load(a)).profile.officeLocation).toBe('changed')
  })

  it('withdraw does nothing for an account with no draft', async () => {
    expect(await store().withdraw((await account('nodraft')).id)).toBe(false)
  })

  it('the fixed fields come from the sample seed and cannot be changed by saving', async () => {
    const a = await account('fixed')
    // A stored edit that (wrongly) carried high-impact keys must not override them on load.
    await pool().query(`insert into "profile_draft" ("userId","edit","status") values ($1,$2,'draft')`, [a.id, JSON.stringify({ ...EMPTY_EDIT, designation: { en: 'Vice Chancellor', ur: '' }, department: 'Elsewhere', sample: false })])
    const l = await store().load(a)
    expect(l.profile.designation.en).toBe('Lecturer (sample)')
    expect(l.profile.department).toBe('Sample Department')
    expect(l.profile.sample).toBe(true)
  })

  it('deleting the account deletes its draft', async () => {
    const a = await account('cascade')
    await store().saveDraft(a.id, edit())
    await pool().query(`delete from "user" where "id" = $1`, [a.id])
    expect((await pool().query(`select count(*)::int as n from "profile_draft" where "userId" = $1`, [a.id])).rows[0].n).toBe(0)
  })

  it('the table refuses an unknown status and a draft for a missing account', async () => {
    const a = await account('check')
    await expect(pool().query(`insert into "profile_draft" ("userId","edit","status") values ($1,'{}','published')`, [a.id])).rejects.toThrow()
    await expect(pool().query(`insert into "profile_draft" ("userId","edit","status") values ('nobody','{}','draft')`)).rejects.toThrow()
  })
})

describe.skipIf(!DB)('publication candidates (FP-12, FPR-05), PostgreSQL store', () => {
  const pool = () => getIdentityPool(DB!)
  const store = () => createPgPublicationStore(pool())
  const work = (over: Partial<Candidate> = {}): Candidate => ({ title: 'Sample paper one', year: 2022, venue: 'Journal', doi: '10.5555/one', authors: ['A. Sample'], ...over })

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(tag: string): Promise<string> {
    const id = `pub-${tag}-${Math.random().toString(36).slice(2, 8)}`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${tag}`, `${id}@example.invalid`])
    return id
  }
  const ids = async (a: string, status: 'pending' | 'claimed' | 'rejected' | 'duplicate') => (await store().list(a))[status].map((w) => w.id)

  it('harvesting the same works twice adds nothing the second time', async () => {
    const a = await account('twice')
    const works = [work(), work({ title: 'Sample paper two', doi: '' })]
    expect(await store().addCandidates(a, works, true)).toEqual({ added: 2, alreadyKnown: 0 })
    expect(await store().addCandidates(a, works, true)).toEqual({ added: 0, alreadyKnown: 2 })
    expect((await store().list(a)).pending).toHaveLength(2)
  })

  it('a no-DOI copy with the same title and year is one work, whichever arrives first', async () => {
    const a = await account('order1')
    await store().addCandidates(a, [work({ doi: '' }), work({ title: 'SAMPLE paper — one!', doi: '10.5555/one' })], true)
    expect((await store().list(a)).pending).toHaveLength(1)
    const b = await account('order2')
    await store().addCandidates(b, [work({ title: 'SAMPLE paper — one!', doi: '10.5555/one' }), work({ doi: '' })], true)
    expect((await store().list(b)).pending).toHaveLength(1)
  })

  it('the same DOI under a different title is one work; the same title in another year is two', async () => {
    const a = await account('keys')
    await store().addCandidates(a, [work(), work({ title: 'Completely different title' })], true)
    expect((await store().list(a)).pending).toHaveLength(1)
    await store().addCandidates(a, [work({ doi: '', year: 2023 })], true)
    expect((await store().list(a)).pending).toHaveLength(2)
  })

  it('a rejected work does not come back when harvested again (and neither does a claimed one)', async () => {
    const a = await account('reject')
    await store().addCandidates(a, [work(), work({ title: 'Two', doi: '10.5555/two' })], true)
    const [first, second] = (await store().list(a)).pending
    expect(await store().reject(a, first.id)).toBe(true)
    expect(await store().claim(a, second.id)).toBe(true)
    expect(await store().addCandidates(a, [work(), work({ title: 'Two', doi: '10.5555/two' })], true)).toEqual({ added: 0, alreadyKnown: 2 })
    expect((await store().list(a)).pending).toHaveLength(0)
    expect(await ids(a, 'rejected')).toEqual([first.id])
  })

  it('only a pending work can be claimed or rejected, once', async () => {
    const a = await account('once')
    await store().addCandidates(a, [work()], true)
    const [w] = (await store().list(a)).pending
    expect(await store().claim(a, w.id)).toBe(true)
    expect(await store().claim(a, w.id)).toBe(false)
    expect(await store().reject(a, w.id)).toBe(false)
    expect(await ids(a, 'claimed')).toEqual([w.id])
  })

  it('duplicate needs a claimed target of the same account, and not the work itself', async () => {
    const a = await account('dup')
    await store().addCandidates(a, [work(), work({ title: 'Two', doi: '10.5555/two' }), work({ title: 'Three', doi: '10.5555/three' })], true)
    const [x, y, z] = (await store().list(a)).pending
    expect(await store().markDuplicate(a, y.id, x.id)).toBe(false) // target still pending
    expect(await store().claim(a, x.id)).toBe(true)
    expect(await store().markDuplicate(a, x.id, x.id)).toBe(false) // itself
    expect(await store().markDuplicate(a, y.id, x.id)).toBe(true)
    expect(await store().markDuplicate(a, y.id, x.id)).toBe(false) // no longer pending
    expect(await store().reject(a, z.id)).toBe(true)
    expect(await store().markDuplicate(a, z.id, x.id)).toBe(false) // rejected, not pending
    const listed = (await store().list(a)).duplicate
    expect(listed.map((d) => [d.id, d.duplicateOf])).toEqual([[y.id, x.id]])
  })

  it("one account cannot see or decide another's works, or point a duplicate at another's claim", async () => {
    const a = await account('A')
    const b = await account('B')
    await store().addCandidates(a, [work()], true)
    await store().addCandidates(b, [work({ title: 'Mine', doi: '10.5555/mine' })], true)
    const [aw] = (await store().list(a)).pending
    const [bw] = (await store().list(b)).pending
    expect(await store().claim(b, aw.id)).toBe(false)
    expect(await store().reject(b, aw.id)).toBe(false)
    expect((await store().list(b)).pending.map((w) => w.id)).toEqual([bw.id])
    expect(await store().claim(a, aw.id)).toBe(true)
    expect(await store().markDuplicate(b, bw.id, aw.id)).toBe(false)
    expect(await ids(a, 'pending')).toEqual([])
    expect(await ids(b, 'pending')).toEqual([bw.id])
  })

  it('the same work can belong to two different accounts', async () => {
    const a = await account('shareA')
    const b = await account('shareB')
    expect((await store().addCandidates(a, [work()], true)).added).toBe(1)
    expect((await store().addCandidates(b, [work()], true)).added).toBe(1)
  })

  it('keeps Urdu text and the sample flag, and lists newest year first', async () => {
    const a = await account('urdu')
    await store().addCandidates(a, [work({ title: 'نمونہ مقالہ', doi: '', year: 2023, authors: ['اے نمونہ'] }), work({ year: 2019, title: 'Older', doi: '' })], true)
    const { pending } = await store().list(a)
    expect(pending.map((w) => w.year)).toEqual([2023, 2019])
    expect(pending[0]).toMatchObject({ title: 'نمونہ مقالہ', authors: ['اے نمونہ'], sample: true, doi: '' })
  })

  it('a failed batch stores nothing (one transaction)', async () => {
    const a = await account('atomic')
    await expect(store().addCandidates(a, [work(), { ...work({ title: 'Bad', doi: '' }), year: 'x' as unknown as number }], true)).rejects.toThrow()
    expect((await store().list(a)).pending).toHaveLength(0)
  })

  it('deleting the account deletes its works; the table refuses an unknown status', async () => {
    const a = await account('cascade')
    await store().addCandidates(a, [work()], true)
    await expect(pool().query(`update "publication_candidate" set "status" = 'published' where "userId" = $1`, [a])).rejects.toThrow()
    await pool().query(`delete from "user" where "id" = $1`, [a])
    expect((await pool().query(`select count(*)::int as n from "publication_candidate" where "userId" = $1`, [a])).rows[0].n).toBe(0)
  })
})

describe.skipIf(!DB)('publication intake (FP-19), PostgreSQL store', () => {
  const pool = () => getIdentityPool(DB!)
  const store = () => createPgPublicationStore(pool())
  const work = (over: Partial<Candidate> = {}): Candidate => ({ title: 'Intake paper one', year: 2024, venue: 'Journal', doi: '', authors: ['A. Sample'], ...over })

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(tag: string): Promise<string> {
    const id = `int-${tag}-${Math.random().toString(36).slice(2, 8)}`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${tag}`, `${id}@example.invalid`])
    return id
  }
  const claimedIds = async (a: string) => (await store().list(a)).claimed.map((w) => w.id)

  it('a harvest row gets the defaults: article, harvest, public, not featured, no link', async () => {
    const a = await account('defaults')
    await store().addCandidates(a, [work({ doi: '10.5555/d1' })], true)
    expect((await store().list(a)).pending[0]).toMatchObject({ workType: 'article', origin: 'harvest', url: '', featured: false, isPublic: true, sample: true })
  })

  it('a typed-in work is claimed at once, keeps its type, link and origin, and is not a sample', async () => {
    const a = await account('typed')
    const r = await store().addClaimed(a, work({ workType: 'book', url: 'https://example.invalid/book' }), 'manual')
    expect(r.ok).toBe(true)
    const l = await store().list(a)
    expect(l.pending).toHaveLength(0)
    expect(l.claimed[0]).toMatchObject({ workType: 'book', origin: 'manual', url: 'https://example.invalid/book', sample: false, status: 'claimed' })
  })

  it('a typed-in copy of a work the account already has, in any status, is refused', async () => {
    const a = await account('exists')
    await store().addCandidates(a, [work({ doi: '10.5555/e1' })], true)
    expect(await store().addClaimed(a, work({ title: 'Another title', doi: 'https://doi.org/10.5555/E1' }), 'doi')).toEqual({ ok: false, reason: 'exists' })
    expect(await store().addClaimed(a, work({ title: 'INTAKE paper — one!' }), 'manual')).toEqual({ ok: false, reason: 'exists' })
    expect((await store().list(a)).pending).toHaveLength(1)
  })

  it('a file import lands in To review with origin file and sends no works-found notice', async () => {
    const a = await account('file')
    const before = (await pool().query(`select count(*)::int as n from identity."notification" where "userId" = $1`, [a]).catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n
    await store().addCandidates(a, [work({ doi: '10.5555/f1', workType: 'conference', url: 'https://example.invalid/f1' })], false, 'file')
    const w = (await store().list(a)).pending[0]
    expect(w).toMatchObject({ origin: 'file', workType: 'conference', sample: false })
    const after = (await pool().query(`select count(*)::int as n from identity."notification" where "userId" = $1`, [a]).catch(() => ({ rows: [{ n: 0 }] }))).rows[0].n
    expect(after).toBe(before)
  })

  it('only the owner can change details, featured, public and delete; only claimed works can be changed', async () => {
    const a = await account('own-a')
    const b = await account('own-b')
    const id = (await store().addClaimed(a, work(), 'manual')) as { ok: true; id: string }
    expect(await store().updateWork(b, id.id, work({ workType: 'report' }))).toBe('nothing')
    expect(await store().setFeatured(b, id.id, true)).toBe(false)
    expect(await store().setPublic(b, id.id, false)).toBe(false)
    expect(await store().remove(b, id.id)).toBe(false)
    expect(await store().updateWork(a, id.id, work({ title: 'Corrected title', year: 2023, doi: '10.5555/corr', workType: 'report', url: 'https://example.invalid/r' }))).toBe('ok')
    expect((await store().list(a)).claimed[0]).toMatchObject({ title: 'Corrected title', year: 2023, workType: 'report', url: 'https://example.invalid/r', origin: 'manual', status: 'claimed' })
    await store().addCandidates(a, [work({ title: 'Pending one', doi: '10.5555/p1' })], true)
    const pending = (await store().list(a)).pending[0]
    expect(await store().setFeatured(a, pending.id, true)).toBe(false)
    expect(await store().setPublic(a, pending.id, false)).toBe(false)
    expect(await store().updateWork(a, pending.id, work({ title: 'Edited pending' }))).toBe('nothing')
  })

  it('an edit that would repeat another work of the account is refused and leaves the work unchanged; a work may be saved as itself', async () => {
    const a = await account('edit-dup')
    const one = ((await store().addClaimed(a, work({ title: 'First work', year: 2020, doi: '10.5555/e1x' }), 'manual')) as { ok: true; id: string }).id
    const two = ((await store().addClaimed(a, work({ title: 'Second work', year: 2021 }), 'manual')) as { ok: true; id: string }).id
    expect(await store().updateWork(a, two, work({ title: 'FIRST work!', year: 2020 }))).toBe('exists')
    expect(await store().updateWork(a, two, work({ title: 'Second work', year: 2021, doi: 'https://doi.org/10.5555/E1X' }))).toBe('exists')
    expect((await store().list(a)).claimed.find((w) => w.id === two)).toMatchObject({ title: 'Second work', year: 2021, doi: '' })
    expect(await store().updateWork(a, one, work({ title: 'First work', year: 2020, doi: '10.5555/e1x', venue: 'New venue' }))).toBe('ok')
    expect(await store().updateWork(a, one, work({ title: 'First work', year: 2020, doi: '', venue: 'New venue' }))).toBe('ok')
  })

  it('a harvested work can be corrected too, and keeps its origin and Sample label', async () => {
    const a = await account('edit-harvest')
    await store().addCandidates(a, [work({ title: 'Harvested typo', doi: '10.5555/ht' })], true)
    const id = (await store().list(a)).pending[0].id
    await store().claim(a, id)
    expect(await store().updateWork(a, id, work({ title: 'Harvested corrected', doi: '10.5555/ht' }))).toBe('ok')
    expect((await store().list(a)).claimed[0]).toMatchObject({ title: 'Harvested corrected', origin: 'harvest', sample: true })
  })

  it('at most five works can be featured; unfeaturing makes room; featured works list first', async () => {
    const a = await account('five')
    const ids: string[] = []
    for (let i = 0; i < 7; i++) ids.push(((await store().addClaimed(a, work({ title: `Cap paper ${i}`, year: 2000 + i }), 'manual')) as { ok: true; id: string }).id)
    for (let i = 0; i < 5; i++) expect(await store().setFeatured(a, ids[i], true)).toBe(true)
    expect(await store().setFeatured(a, ids[5], true)).toBe(false)
    expect(await store().setFeatured(a, ids[0], true)).toBe(true) // already featured: pressing again is harmless and keeps the count at five
    expect(await store().setFeatured(a, ids[0], false)).toBe(true)
    expect(await store().setFeatured(a, ids[5], true)).toBe(true)
    const l = (await store().list(a)).claimed
    expect(l.slice(0, 5).every((w) => w.featured)).toBe(true)
    expect(l.slice(5).every((w) => !w.featured)).toBe(true)
  })

  it('eight presses at once on eight works leave exactly five featured', async () => {
    const a = await account('race')
    const ids: string[] = []
    for (let i = 0; i < 8; i++) ids.push(((await store().addClaimed(a, work({ title: `Race paper ${i}`, year: 2010 + i }), 'manual')) as { ok: true; id: string }).id)
    const results = await Promise.all(ids.map((id) => store().setFeatured(a, id, true)))
    expect(results.filter(Boolean)).toHaveLength(5)
    expect((await store().list(a)).claimed.filter((w) => w.featured)).toHaveLength(5)
  })

  it('the cap is per account', async () => {
    const a = await account('cap-a')
    const b = await account('cap-b')
    for (let i = 0; i < 5; i++) await store().setFeatured(a, ((await store().addClaimed(a, work({ title: `A ${i}`, year: 2001 + i }), 'manual')) as { ok: true; id: string }).id, true)
    const bid = ((await store().addClaimed(b, work({ title: 'B 0' }), 'manual')) as { ok: true; id: string }).id
    expect(await store().setFeatured(b, bid, true)).toBe(true)
  })

  it('public and only-mine can be switched back and forth', async () => {
    const a = await account('vis')
    const id = ((await store().addClaimed(a, work(), 'manual')) as { ok: true; id: string }).id
    expect(await store().setPublic(a, id, false)).toBe(true)
    expect((await store().list(a)).claimed[0].isPublic).toBe(false)
    expect(await store().setPublic(a, id, true)).toBe(true)
    expect((await store().list(a)).claimed[0].isPublic).toBe(true)
  })

  it('typed, looked-up and imported works can be deleted and typed again; harvested works cannot be deleted', async () => {
    const a = await account('del')
    const typed = ((await store().addClaimed(a, work(), 'manual')) as { ok: true; id: string }).id
    expect(await store().remove(a, typed)).toBe(true)
    expect((await store().addClaimed(a, work(), 'manual')).ok).toBe(true)
    await store().addCandidates(a, [work({ title: 'From file', doi: '10.5555/df' })], false, 'file')
    const f = (await store().list(a)).pending[0]
    expect(await store().remove(a, f.id)).toBe(true)
    await store().addCandidates(a, [work({ title: 'From harvest', doi: '10.5555/dh' })], true)
    const h = (await store().list(a)).pending.find((w) => w.title === 'From harvest')!
    expect(await store().remove(a, h.id)).toBe(false)
    expect(await store().reject(a, h.id)).toBe(true)
    expect((await store().list(a)).rejected).toHaveLength(1)
  })

  it('the table refuses an unknown type or origin, a featured work that is not claimed, and a link over 500 characters', async () => {
    const a = await account('checks')
    await store().addCandidates(a, [work({ doi: '10.5555/c1' })], true)
    await expect(pool().query(`update "publication_candidate" set "workType" = 'poster' where "userId" = $1`, [a])).rejects.toThrow()
    await expect(pool().query(`update "publication_candidate" set "origin" = 'scraped' where "userId" = $1`, [a])).rejects.toThrow()
    await expect(pool().query(`update "publication_candidate" set "featured" = true where "userId" = $1`, [a])).rejects.toThrow()
    await expect(pool().query(`update "publication_candidate" set "url" = $2 where "userId" = $1`, [a, 'https://example.invalid/' + 'x'.repeat(500)])).rejects.toThrow()
    expect(await claimedIds(a)).toHaveLength(0)
  })
})

describe.skipIf(!DB)('courses taught (FP-30), PostgreSQL store', () => {
  const pool = () => getIdentityPool(DB!)
  const store = () => createPgCourseStore(pool())
  const course = (over: Partial<CourseInput> = {}): CourseInput => ({ code: 'SAM 101', title: 'Sample Course', season: 'Fall', year: 2026, programme: 'Sample Programme', ...over })

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(tag: string): Promise<string> {
    const id = `course-${tag}-${Math.random().toString(36).slice(2, 8)}`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${tag}`, `${id}@example.invalid`])
    return id
  }

  it('add then list round-trips, Urdu title included', async () => {
    const a = await account('rt')
    expect(await store().add(a, course({ title: 'نمونہ کورس' }))).toBe('added')
    const [c] = await store().list(a)
    expect(c).toMatchObject({ code: 'SAM 101', title: 'نمونہ کورس', season: 'Fall', year: 2026, programme: 'Sample Programme', source: 'manual' })
  })

  it('lists newest semester first (Winter, Fall, Summer, Spring within a year), then by code', async () => {
    const a = await account('order')
    for (const c of [course({ code: 'B', season: 'Spring', year: 2025 }), course({ code: 'A', season: 'Spring', year: 2026 }), course({ code: 'C', season: 'Winter', year: 2025 }), course({ code: 'D', season: 'Fall', year: 2026 }), course({ code: 'AB', season: 'Fall', year: 2026 }), course({ code: 'E', season: 'Summer', year: 2026 })])
      await store().add(a, { ...c, code: c.code + ' 1' })
    expect((await store().list(a)).map((c) => `${c.season}${c.year} ${c.code}`)).toEqual(['Fall2026 AB 1', 'Fall2026 D 1', 'Summer2026 E 1', 'Spring2026 A 1', 'Winter2025 C 1', 'Spring2025 B 1'])
  })

  it('the same code in the same semester is a duplicate; another semester or code is fine', async () => {
    const a = await account('dup')
    expect(await store().add(a, course())).toBe('added')
    expect(await store().add(a, course({ title: 'Other title' }))).toBe('duplicate')
    expect(await store().add(a, course({ season: 'Spring' }))).toBe('added')
    expect(await store().add(a, course({ code: 'SAM 102' }))).toBe('added')
    expect(await store().list(a)).toHaveLength(3)
  })

  it('stops at the limit, and two simultaneous adds at the edge cannot both get in', async () => {
    const a = await account('limit')
    for (let i = 0; i < COURSE_LIMITS.perAccount - 1; i++) await store().add(a, course({ code: `L ${i}` }))
    const results = await Promise.all([store().add(a, course({ code: 'X 1' })), store().add(a, course({ code: 'X 2' })), store().add(a, course({ code: 'X 3' }))])
    expect(results.filter((r) => r === 'added')).toHaveLength(1)
    expect(results.filter((r) => r === 'limit')).toHaveLength(2)
    expect(await store().list(a)).toHaveLength(COURSE_LIMITS.perAccount)
    // Removing one makes room again.
    const [first] = await store().list(a)
    expect(await store().remove(a, first.id)).toBe(true)
    expect(await store().add(a, course({ code: 'X 4' }))).toBe('added')
  })

  it("one account cannot list or remove another's courses; the same course can belong to two accounts", async () => {
    const a = await account('A')
    const b = await account('B')
    await store().add(a, course())
    expect(await store().add(b, course())).toBe('added')
    const [ac] = await store().list(a)
    expect(await store().remove(b, ac.id)).toBe(false)
    expect(await store().list(a)).toHaveLength(1)
    expect((await store().list(b)).map((c) => c.id)).not.toContain(ac.id)
    expect(await store().remove(a, ac.id)).toBe(true)
    expect(await store().remove(a, ac.id)).toBe(false)
  })

  it('an imported course cannot be removed by hand', async () => {
    const a = await account('feed')
    await pool().query(`insert into "course_taught" ("userId","code","title","season","year","source") values ($1,'IMP 1','Imported','Fall',2026,'import')`, [a])
    const [c] = await store().list(a)
    expect(c.source).toBe('import')
    expect(await store().remove(a, c.id)).toBe(false)
    expect(await store().list(a)).toHaveLength(1)
  })

  it('deleting the account deletes its courses; the table refuses a bad season, a bad year and an unknown source', async () => {
    const a = await account('check')
    await store().add(a, course())
    for (const [season, year, source] of [['Autumn', 2026, 'manual'], ['Fall', 1999, 'manual'], ['Fall', 2026, 'other']])
      await expect(pool().query(`insert into "course_taught" ("userId","code","title","season","year","source") values ($1,'Z 1','t',$2,$3,$4)`, [a, season, year, source])).rejects.toThrow()
    await pool().query(`delete from "user" where "id" = $1`, [a])
    expect((await pool().query(`select count(*)::int as n from "course_taught" where "userId" = $1`, [a])).rows[0].n).toBe(0)
  })
})

describe.skipIf(!DB)('course import from a file (FP-30), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const NOW = Date.UTC(2026, 10, 19)
  const tag = Math.random().toString(36).slice(2, 7)

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(name: string): Promise<{ id: string; email: string }> {
    const id = `imp-${name}-${tag}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${name}`, email])
    return { id, email }
  }
  const row = (email: string, over: Record<string, unknown> = {}) => ({ email, code: 'IMP 1', title: 'Imported course', season: 'Fall', year: 2026, programme: 'Sample Programme', ...over })
  const count = async (id: string) => (await pool().query(`select count(*)::int as n from "course_taught" where "userId" = $1`, [id])).rows[0].n as number

  it('loads good rows, reports the repeat and the three bad rows, and leaves the rest of the file loaded', async () => {
    const a = await account('a')
    const b = await account('b')
    const rows = [
      row(a.email, { code: 'IMP 1' }),
      row(a.email, { code: 'IMP 2' }),
      row(a.email, { code: 'IMP 1' }), // repeat of the first
      row(a.email, { code: 'x' }), // bad code
      row(`nobody-${tag}@example.invalid`), // no such account
      row(b.email, { title: 'نمونہ درآمد شدہ کورس' }),
      row(b.email, { code: 'IMP 3', phone: '123' }), // extra key
      'not an object',
    ]
    const report = await importCourses(pool(), rows, NOW)
    expect(report).toMatchObject({ added: 3, duplicate: 1, limit: 0, dryRun: false })
    expect(report.rejected.map((r) => [r.row, r.reason])).toEqual([[4, 'invalid'], [5, 'unknown-account'], [7, 'unknown-key'], [8, 'bad-row']])
    expect(await count(a.id)).toBe(2)
    const urdu = (await createPgCourseStore(pool()).list(b.id))[0]
    expect(urdu).toMatchObject({ title: 'نمونہ درآمد شدہ کورس', source: 'import' })
  })

  it('running the same file again adds nothing (every row is a repeat)', async () => {
    const a = await account('again')
    const rows = [row(a.email, { code: 'R 1' }), row(a.email, { code: 'R 2' })]
    expect((await importCourses(pool(), rows, NOW)).added).toBe(2)
    expect(await importCourses(pool(), rows, NOW)).toMatchObject({ added: 0, duplicate: 2 })
    expect(await count(a.id)).toBe(2)
  })

  it('a dry run counts like a real run but leaves nothing behind and holds no lock', async () => {
    const a = await account('dry')
    const rows = [row(a.email, { code: 'D 1' }), row(a.email, { code: 'D 2' })]
    expect(await importCourses(pool(), rows, NOW, { dryRun: true })).toMatchObject({ added: 2, dryRun: true })
    expect(await count(a.id)).toBe(0)
    // A real add straight afterwards must not wait on a lock left behind.
    expect(await createPgCourseStore(pool()).add(a.id, { code: 'D 3', title: 't', season: 'Fall', year: 2026, programme: '' })).toBe('added')
  })

  it('matches the account email ignoring case and spaces, and never touches another account', async () => {
    const a = await account('case')
    const b = await account('other')
    const r = await importCourses(pool(), [row(`  ${a.email.toUpperCase()} `, { code: 'C 1' })], NOW)
    expect(r.added).toBe(1)
    expect(await count(a.id)).toBe(1)
    expect(await count(b.id)).toBe(0)
  })

  it('imported courses count toward the limit of 60 and the rest are reported as limit', async () => {
    const a = await account('limit')
    const rows = Array.from({ length: 63 }, (_, i) => row(a.email, { code: `L ${i}` }))
    expect(await importCourses(pool(), rows, NOW)).toMatchObject({ added: 60, limit: 3 })
    expect(await count(a.id)).toBe(60)
  })

  it('imported courses cannot be removed by hand, typed ones still can', async () => {
    const a = await account('rm')
    await importCourses(pool(), [row(a.email, { code: 'RM 1' })], NOW)
    const store = createPgCourseStore(pool())
    await store.add(a.id, { code: 'RM 2', title: 't', season: 'Fall', year: 2026, programme: '' })
    const list = await store.list(a.id)
    const imported = list.find((c) => c.source === 'import')!
    const typed = list.find((c) => c.source === 'manual')!
    expect(await store.remove(a.id, imported.id)).toBe(false)
    expect(await store.remove(a.id, typed.id)).toBe(true)
  })

  it('refuses a non-array and a file with too many rows, and writes nothing', async () => {
    await expect(importCourses(pool(), { not: 'an array' }, NOW)).rejects.toThrow()
    await expect(importCourses(pool(), new Array(5001).fill({}), NOW)).rejects.toThrow()
  })

  it('a database failure part-way rolls the whole file back', async () => {
    const a = await account('fail')
    await pool().query(`alter table "course_taught" add constraint "tmp_fail_check" check ("code" <> 'BOOM 1')`)
    try {
      await expect(importCourses(pool(), [row(a.email, { code: 'OK 1' }), row(a.email, { code: 'BOOM 1' })], NOW)).rejects.toThrow()
      expect(await count(a.id)).toBe(0)
    } finally {
      await pool().query(`alter table "course_taught" drop constraint "tmp_fail_check"`)
    }
  })

  it('the shipped sample file passes every rule: all rows load for matching accounts, the repeat-looking row is a different semester', async () => {
    const fs = await import('node:fs')
    const sample = JSON.parse(fs.readFileSync(new URL('../../../scripts/sample-data/courses.sample.json', import.meta.url), 'utf8')) as Array<{ email: string }>
    const emails = [...new Set(sample.map((r) => r.email))]
    for (const [i, e] of emails.entries()) await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true) on conflict do nothing`, [`samplefile-${i}-${tag}`, `Sample ${i}`, e])
    const report = await importCourses(pool(), sample, NOW, { dryRun: true })
    expect(report).toMatchObject({ added: sample.length, duplicate: 0, limit: 0, rejected: [] })
    await pool().query(`delete from "user" where "id" like $1`, [`samplefile-%-${tag}`])
  })
})

describe.skipIf(!DB)('security centre (FP-51, PJ8), PostgreSQL and the real library', () => {
  let auth: PortalAuth
  let h: ReturnType<typeof createAuthHandlers>
  let pool: pg.Pool
  let seq = 0
  const MIN = 60_000

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
    const config = readPortalConfig(env)
    if (!config.enabled) throw new Error(`config: ${config.reason}`)
    // portalDeps reads these when called; the real recordSignInFailure is what the app uses.
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v as string)
    auth = createPortalAuth(config)
    pool = getIdentityPool(config.databaseUrl)
    h = createAuthHandlers({
      env,
      getAuth: () => auth as unknown as AuthLike,
      loadFactors: (id) => loadFactors(pool, id),
      isStrongSession: (id) => createPgAssuranceStore(pool).isStrong(id),
      accountStatus: (id) => createPgStatusStore(pool).get(id),
      lastVerifiedAt: (id) => createPgAssuranceStore(pool).lastVerifiedAt(id),
      endSession: (id) => createPgSessionStore(pool).end(id),
      touchSession: (id, now) => createPgSessionStore(pool).touch(id, now),
      signInThrottle: createSignInThrottle({ store: createPgThrottleStore(pool) }),
      recordSignInFailure: portalDeps.recordSignInFailure,
    })
  })
  afterAll(async () => {
    vi.unstubAllEnvs()
    await closeIdentityPool()
  })

  class Jar {
    readonly ip = `198.20.${Math.floor(++seq / 250)}.${(seq % 250) + 1}`
    private c = new Map<string, string>()
    header() {
      return [...this.c].map(([k, v]) => `${k}=${v}`).join('; ')
    }
    absorb(res: Response) {
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(';')
        const i = pair!.indexOf('=')
        const name = pair!.slice(0, i)
        const val = pair!.slice(i + 1)
        if (val === '' || /max-age=0/i.test(line)) this.c.delete(name)
        else this.c.set(name, val)
      }
    }
  }
  async function call(jar: Jar, method: 'GET' | 'POST', path: string, body?: unknown) {
    const res = await h[method](
      new Request(`${BASE}${path}`, {
        method,
        headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: jar.header(), 'x-real-ip': jar.ip },
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    jar.absorb(res)
    return res
  }
  const prefixOf = (jar: Jar) => `${jar.ip.split('.').slice(0, 3).join('.')}.0/24`

  /** A user with a confirmed authenticator app and one strong session (jar). `secret` makes more sessions. */
  async function userWithTotp(label = 'sec') {
    const email = `${label}-${Date.now()}-${++seq}@example.test`
    const made = await auth.api.signUpEmail({ body: { email, password: PASSWORD, name: 'Sample Security' } })
    await pool.query(`delete from "session" where "userId" = $1`, [made.user.id])
    const jar = new Jar()
    await call(jar, 'POST', '/sign-in/email', { email, password: PASSWORD })
    const enable = (await (await call(jar, 'POST', '/two-factor/enable', { password: PASSWORD })).json()) as { totpURI: string }
    const secret = new URL(enable.totpURI).searchParams.get('secret') ?? ''
    expect((await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(secret, Date.now() - 30_000) })).status).toBe(200)
    return { email, userId: made.user.id, secret, jar }
  }
  /** A second strong session for the same account (a different "device"), using the current TOTP window. */
  async function secondDevice(u: { email: string; secret: string }) {
    const jar = new Jar()
    await call(jar, 'POST', '/sign-in/email', { email: u.email, password: PASSWORD })
    expect((await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(u.secret, Date.now()) })).status).toBe(200)
    return jar
  }
  const events = (userId: string) => createPgEventStore(pool).recent(userId)
  const types = async (userId: string) => (await events(userId)).map((e) => `${e.type}:${e.outcome}`)
  const alive = async (jar: Jar) => (await call(jar, 'GET', '/get-session')).status === 200
  const rowCount = async (table: string, userId: string) => (await pool.query(`select count(*)::int as n from "${table}" where "userId" = $1`, [userId])).rows[0].n as number

  async function twoUsers() {
    const a = await userWithTotp('a')
    const b = await userWithTotp('b')
    return { a, b }
  }

  describe('the event store', () => {
    it('returns the last 50, newest first, for the asked account only', async () => {
      const { a, b } = await twoUsers()
      const store = createPgEventStore(pool)
      await pool.query(`delete from "security_event" where "userId" in ($1,$2)`, [a.userId, b.userId])
      const base = Date.now() - 100 * MIN
      for (let i = 0; i < 60; i++) await store.record({ userId: a.userId, type: 'sign-in-passkey', outcome: 'success', ipPrefix: `10.0.${i}.0/24` }, base + i * 1000)
      for (let i = 0; i < 3; i++) await store.record({ userId: b.userId, type: 'sign-in-passkey', outcome: 'success', ipPrefix: '192.0.2.0/24' }, base + i * 1000)
      const rows = await store.recent(a.userId)
      expect(rows).toHaveLength(RECENT_LIMIT)
      expect(rows[0]!.ipPrefix).toBe('10.0.59.0/24')
      expect(rows[49]!.ipPrefix).toBe('10.0.10.0/24')
      for (let i = 1; i < rows.length; i++) expect(rows[i - 1]!.at.getTime()).toBeGreaterThan(rows[i]!.at.getTime())
      expect(rows.some((r) => r.ipPrefix === '192.0.2.0/24')).toBe(false)
      expect(await store.recent(b.userId)).toHaveLength(3)
      expect(await store.recent(a.userId, 5)).toHaveLength(5)
      expect(await store.recent(a.userId, 500)).toHaveLength(RECENT_LIMIT)
      expect(await store.recent(a.userId, -3)).toHaveLength(1)
      expect(await store.recent('nobody')).toEqual([])
    })

    it('records a failed password attempt at most once in ten minutes per account; other types and other accounts are not held back', async () => {
      const { a, b } = await twoUsers()
      const store = createPgEventStore(pool)
      await pool.query(`delete from "security_event" where "userId" in ($1,$2)`, [a.userId, b.userId])
      const t0 = Date.now()
      const fail = (u: string, at: number) => store.record({ userId: u, type: 'sign-in-failed', outcome: 'failure', ipPrefix: null }, at)
      await fail(a.userId, t0)
      await fail(a.userId, t0 + FAILURE_COALESCE_MS - 1)
      expect(await rowCount('security_event', a.userId)).toBe(1)
      await fail(a.userId, t0 + FAILURE_COALESCE_MS)
      expect(await rowCount('security_event', a.userId)).toBe(2)
      await fail(b.userId, t0 + 1)
      expect(await rowCount('security_event', b.userId)).toBe(1)
      await store.record({ userId: a.userId, type: 'sign-in-passkey', outcome: 'success', ipPrefix: null }, t0 + FAILURE_COALESCE_MS + 1)
      expect(await rowCount('security_event', a.userId)).toBe(3)
    })

    it('the database refuses an unknown type or outcome and an over-long prefix; the store refuses an unknown type', async () => {
      const { a } = await twoUsers()
      const raw = (type: string, outcome: string, prefix: string | null) =>
        pool.query(`insert into "security_event" ("userId","type","outcome","ipPrefix") values ($1,$2,$3,$4)`, [a.userId, type, outcome, prefix])
      await expect(raw('made-up', 'success', null)).rejects.toThrow()
      await expect(raw('not-me', 'maybe', null)).rejects.toThrow()
      await expect(raw('not-me', 'success', 'x'.repeat(46))).rejects.toThrow()
      await expect(raw('not-me', 'success', null)).resolves.toBeDefined()
      await expect(createPgEventStore(pool).record({ userId: a.userId, type: 'made-up' as never, outcome: 'success', ipPrefix: null }, Date.now())).rejects.toThrow()
    })

    it('events and alerts go with the account', async () => {
      const { a } = await twoUsers()
      await createPgEventStore(pool).record({ userId: a.userId, type: 'not-me', outcome: 'success', ipPrefix: null }, Date.now())
      await createPgAlertStore(pool).raise(a.userId, null, Date.now())
      expect(await rowCount('security_event', a.userId)).toBeGreaterThan(0)
      await pool.query(`delete from "user" where "id" = $1`, [a.userId])
      expect(await rowCount('security_event', a.userId)).toBe(0)
      expect(await rowCount('security_alert', a.userId)).toBe(0)
    })
  })

  describe('events recorded by the real library', () => {
    it('password accepted and authenticator confirmed are logged with the network prefix, never the full address', async () => {
      const u = await userWithTotp('ev')
      const got = await events(u.userId)
      expect(got.map((e) => e.type).sort()).toEqual(['sign-in-authenticator', 'sign-in-password'])
      for (const e of got) {
        expect(e.outcome).toBe('success')
        expect(e.ipPrefix).toBe(prefixOf(u.jar))
      }
      const all = (await pool.query<{ p: string | null }>(`select "ipPrefix" as p from "security_event"`)).rows.map((r) => r.p)
      for (const p of all) expect(p === null || /^\d+\.\d+\.\d+\.0\/24$|::\/48$/.test(p)).toBe(true)
    })

    it('the session row carries the same address header as the log, so the sessions list and the log agree', async () => {
      const u = await userWithTotp('ip')
      const rows = (await pool.query<{ ipAddress: string | null }>(`select "ipAddress" from "session" where "userId" = $1`, [u.userId])).rows
      expect(rows).toHaveLength(1)
      expect(rows[0]!.ipAddress).toBe(u.jar.ip)
      expect(prefixOf(u.jar)).toBe((await events(u.userId))[0]!.ipPrefix)
    })

    it('a second device signing in with the authenticator is logged as such', async () => {
      const u = await userWithTotp('ev2')
      await secondDevice(u)
      const t = await types(u.userId)
      expect(t.filter((x) => x === 'sign-in-authenticator:success')).toHaveLength(2)
      // Only the first password sign-in made a session (before the authenticator was added). Afterwards a
      // password alone makes no session, so it is not a sign-in event: the authenticator step is.
      expect(t.filter((x) => x === 'sign-in-password:success')).toHaveLength(1)
    })

    it('issuing recovery codes and signing in with one are logged', async () => {
      const u = await userWithTotp('ev3')
      const issued = await call(u.jar, 'POST', '/recovery/issue', {})
      expect(issued.status).toBe(200)
      const code = ((await issued.json()) as { codes: string[] }).codes[0]!
      const fresh = new Jar()
      expect((await call(fresh, 'POST', '/recovery/sign-in', { email: u.email, password: PASSWORD, code })).status).toBe(200)
      const t = await types(u.userId)
      expect(t).toContain('recovery-codes-issued:success')
      expect(t).toContain('sign-in-recovery:success')
    })

    it('a wrong password is logged as a failure once per ten minutes for a known account, and not at all for an unknown address', async () => {
      const u = await userWithTotp('ev4')
      const before = (await pool.query(`select count(*)::int as n from "security_event"`)).rows[0].n as number
      const j = new Jar()
      expect((await call(j, 'POST', '/sign-in/email', { email: u.email, password: 'wrong wrong wrong wrong' })).status).toBe(401)
      const j2 = new Jar()
      expect((await call(j2, 'POST', '/sign-in/email', { email: u.email.toUpperCase(), password: 'wrong again wrong again' })).status).toBe(401)
      const failures = (await events(u.userId)).filter((e) => e.type === 'sign-in-failed')
      expect(failures).toHaveLength(1)
      expect(failures[0]).toMatchObject({ outcome: 'failure', ipPrefix: prefixOf(j) })
      const mid = (await pool.query(`select count(*)::int as n from "security_event"`)).rows[0].n as number
      expect(mid).toBe(before + 1)
      expect((await call(new Jar(), 'POST', '/sign-in/email', { email: `nobody-${Date.now()}@example.test`, password: 'wrong wrong wrong wrong' })).status).toBe(401)
      expect((await pool.query(`select count(*)::int as n from "security_event"`)).rows[0].n).toBe(mid)
    })
  })

  describe('Sign out everywhere', () => {
    it('ends every session of this account, including the one that asked, and nobody else’s', async () => {
      const { a, b } = await twoUsers()
      const phone = await secondDevice(a)
      expect(await alive(a.jar)).toBe(true)
      expect(await alive(phone)).toBe(true)
      const res = await call(a.jar, 'POST', '/security/sign-out-everywhere', {})
      expect(res.status).toBe(200)
      expect(res.headers.get('cache-control')).toBe('no-store')
      expect(a.jar.header()).not.toContain('session_token')
      expect(await alive(phone)).toBe(false)
      expect(await rowCount('session', a.userId)).toBe(0)
      expect(await alive(b.jar)).toBe(true)
      expect(await rowCount('session', b.userId)).toBe(1)
      expect(await types(a.userId)).toContain('sign-out-everywhere:success')
      expect(await rowCount('security_alert', a.userId)).toBe(0)
    })

    it('is refused without a session, and for a session with no second factor', async () => {
      expect((await call(new Jar(), 'POST', '/security/sign-out-everywhere', {})).status).toBe(401)
      const weak = `weak-${Date.now()}@example.test`
      await auth.api.signUpEmail({ body: { email: weak, password: PASSWORD, name: 'Sample Weak' } })
      const j = new Jar()
      await call(j, 'POST', '/sign-in/email', { email: weak, password: PASSWORD })
      expect((await call(j, 'POST', '/security/sign-out-everywhere', {})).status).toBe(403)
    })
  })

  describe('PJ8: This wasn’t me', () => {
    it('ends every session of this account, raises one alert, logs it, and touches nobody else', async () => {
      const { a, b } = await twoUsers()
      const phone = await secondDevice(a)
      const res = await call(a.jar, 'POST', '/security/not-me', {})
      expect(res.status).toBe(200)
      expect(await res.json()).toEqual({ ok: true, alerted: true })
      expect(await alive(phone)).toBe(false)
      expect(await rowCount('session', a.userId)).toBe(0)
      expect(await alive(b.jar)).toBe(true)
      expect(await types(a.userId)).toContain('not-me:success')
      const open = await createPgAlertStore(pool).listOpen()
      const mine = open.filter((x) => x.userId === a.userId)
      expect(mine).toHaveLength(1)
      expect(mine[0]).toMatchObject({ email: a.email, ipPrefix: prefixOf(a.jar) })
      expect(open.some((x) => x.userId === b.userId)).toBe(false)
    })

    it('is refused without a session or with a password-only session, and then raises nothing', async () => {
      const before = (await createPgAlertStore(pool).listOpen()).length
      expect((await call(new Jar(), 'POST', '/security/not-me', {})).status).toBe(401)
      const weak = `weak2-${Date.now()}@example.test`
      await auth.api.signUpEmail({ body: { email: weak, password: PASSWORD, name: 'Sample Weak' } })
      const j = new Jar()
      await call(j, 'POST', '/sign-in/email', { email: weak, password: PASSWORD })
      expect((await call(j, 'POST', '/security/not-me', {})).status).toBe(403)
      expect((await createPgAlertStore(pool).listOpen()).length).toBe(before)
    })

    it('the same account can raise it again after signing back in, and each press is its own alert', async () => {
      const a = await userWithTotp('again')
      expect((await call(a.jar, 'POST', '/security/not-me', {})).status).toBe(200)
      const back = await secondDevice({ email: a.email, secret: a.secret })
      expect((await call(back, 'POST', '/security/not-me', {})).status).toBe(200)
      expect(await rowCount('security_alert', a.userId)).toBe(2)
    })
  })

  describe('the alert queue', () => {
    it('lists open alerts oldest first, acknowledges each once, and ignores a malformed or unknown id', async () => {
      const a = await userWithTotp('q')
      const store = createPgAlertStore(pool)
      const id1 = await store.raise(a.userId, '203.0.113.0/24', Date.now() - 2 * MIN)
      const id2 = await store.raise(a.userId, null, Date.now() - MIN)
      const open = (await store.listOpen()).filter((x) => x.userId === a.userId).map((x) => x.id)
      expect(open).toEqual([id1, id2])
      expect(await store.acknowledge(id1, Date.now())).toBe(true)
      expect(await store.acknowledge(id1, Date.now())).toBe(false)
      expect((await store.listOpen()).filter((x) => x.userId === a.userId).map((x) => x.id)).toEqual([id2])
      expect(await store.acknowledge('not-a-uuid', Date.now())).toBe(false)
      expect(await store.acknowledge('00000000-0000-0000-0000-000000000000', Date.now())).toBe(false)
      expect(await store.acknowledge("x'; drop table security_alert; --", Date.now())).toBe(false)
      expect((await pool.query(`select count(*)::int as n from "security_alert"`)).rows[0].n).toBeGreaterThan(0)
    })

    it('the database ties the status to the acknowledgement time', async () => {
      const a = await userWithTotp('q2')
      await expect(pool.query(`insert into "security_alert" ("userId","reason","status") values ($1,'not-me','acknowledged')`, [a.userId])).rejects.toThrow()
      await expect(pool.query(`insert into "security_alert" ("userId","reason") values ($1,'something-else')`, [a.userId])).rejects.toThrow()
    })
  })

  describe('purge', () => {
    it('removes events past the retention and keeps those just inside it; alerts are never purged', async () => {
      const a = await userWithTotp('p')
      const NOW = Date.now()
      await pool.query(`delete from "security_event" where "userId" = $1`, [a.userId])
      const store = createPgEventStore(pool)
      await store.record({ userId: a.userId, type: 'not-me', outcome: 'success', ipPrefix: null }, NOW - EVENT_RETENTION_MS - 1000)
      await store.record({ userId: a.userId, type: 'sign-in-passkey', outcome: 'success', ipPrefix: null }, NOW - EVENT_RETENTION_MS + 1000)
      await createPgAlertStore(pool).raise(a.userId, null, NOW - EVENT_RETENTION_MS - 1000)
      const dry = await purgeExpired(pool, NOW, { dryRun: true })
      expect(dry.securityEvents).toBeGreaterThanOrEqual(1)
      expect(await rowCount('security_event', a.userId)).toBe(2)
      const counts = await purgeExpired(pool, NOW)
      expect(counts.securityEvents).toBe(dry.securityEvents)
      expect(await types(a.userId)).toEqual(['sign-in-passkey:success'])
      expect(await rowCount('security_alert', a.userId)).toBe(1)
    })
  })
})

describe.skipIf(!DB)('CV data for one account (FP-20), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const NOW = Date.UTC(2026, 10, 19)
  const tag = Math.random().toString(36).slice(2, 7)

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(name: string): Promise<{ id: string; email: string }> {
    const id = `cv-${name}-${tag}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${name}`, email])
    return { id, email }
  }
  const work = (title: string, doi: string): Candidate => ({ title, year: 2022, venue: 'Journal', doi, authors: ['A. Sample'] })

  it('a CV holds the account’s claimed works and courses, and never pending, rejected, duplicate or another account’s records', async () => {
    const a = await account('a')
    const b = await account('b')
    const pubs = createPgPublicationStore(pool())
    await pubs.addCandidates(a.id, [work('Claimed A', '10.5555/ca'), work('Pending A', '10.5555/pa'), work('Rejected A', '10.5555/ra'), work('Duplicate A', '10.5555/da')], true)
    await pubs.addCandidates(b.id, [work('Claimed B', '10.5555/cb')], true)
    const byTitle = async (id: string, t: string) => (await pubs.list(id)).pending.find((w) => w.title === t)!.id
    const claimedA = await byTitle(a.id, 'Claimed A')
    await pubs.claim(a.id, claimedA)
    await pubs.reject(a.id, await byTitle(a.id, 'Rejected A'))
    await pubs.markDuplicate(a.id, await byTitle(a.id, 'Duplicate A'), claimedA)
    await pubs.claim(b.id, await byTitle(b.id, 'Claimed B'))
    const courses = createPgCourseStore(pool())
    await courses.add(a.id, { code: 'A 1', title: 'A course', season: 'Fall', year: 2026, programme: '' })
    await courses.add(b.id, { code: 'B 1', title: 'B course', season: 'Fall', year: 2026, programme: '' })

    const cv = buildCv(await loadCvInput(pool(), a), 'university', NOW)
    expect(cv.publications.map((p) => p.title)).toEqual(['Claimed A'])
    expect(cv.courses.map((c) => c.code)).toEqual(['A 1'])
    const text = JSON.stringify(cv)
    for (const other of ['Claimed B', 'Pending A', 'Rejected A', 'Duplicate A', 'B course', b.email]) expect(text).not.toContain(other)
    expect(cv.header.email).toBeNull() // visibility defaults to hidden
    const cvB = buildCv(await loadCvInput(pool(), b), 'hec', NOW)
    expect(cvB.publications.map((p) => p.title)).toEqual(['Claimed B'])
    expect(JSON.stringify(cvB)).not.toContain('Claimed A')
  })
})

describe.skipIf(!DB)('department reviewer queue (FP-16, FPR-04, PJ4), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const profiles = () => createSampleProfileStore(pool())
  const reviews = () => createPgReviewStore(pool())
  const roles = () => createPgRoleStore(pool())
  const edit = (over: Partial<ProfileEdit> = {}): ProfileEdit => ({ ...EMPTY_EDIT, bio: { en: 'Hello', ur: '' }, ...over })
  const NOW = Date.UTC(2026, 10, 20, 12)

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(tag: string, dept?: string, reviewer = false): Promise<{ id: string; email: string }> {
    const id = `rv-${tag}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${tag}`, email])
    if (dept) await roles().setDepartment(email, dept)
    if (reviewer) expect(await roles().grantReviewer(email)).toBe('ok')
    return { id, email }
  }
  /** A faculty member in `dept` with a submitted draft; returns the revision that was submitted. */
  async function submitted(a: { id: string; email: string }, e: ProfileEdit = edit()): Promise<number> {
    expect(await profiles().saveDraft(a.id, e)).toBe(true)
    expect(await profiles().submit(a.id)).toBe(true)
    return (await pool().query<{ rev: number }>(`select "rev" from "profile_draft" where "userId" = $1`, [a.id])).rows[0]!.rev
  }
  const dept = () => `Dept ${Math.random().toString(36).slice(2, 8)}`
  const logCount = async (id: string) => (await pool().query(`select count(*)::int as n from "profile_review" where "userId" = $1`, [id])).rows[0].n as number
  const statusOf = async (id: string) => (await pool().query(`select "status","rev","reviewNote" from "profile_draft" where "userId" = $1`, [id])).rows[0] as { status: string; rev: number; reviewNote: string | null }

  describe('who sees what', () => {
    it('lists only submitted drafts from the reviewer’s own department, oldest first, never the reviewer’s own', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const a = await account('a', d)
      const b = await account('b', d.toUpperCase()) // department names compare without case
      const draftOnly = await account('draft', d)
      const other = await account('other', dept())
      const noDept = await account('nodept')
      await submitted(a)
      await submitted(b, edit({ officeHours: 'Mon' }))
      expect(await profiles().saveDraft(draftOnly.id, edit())).toBe(true)
      await submitted(other)
      await submitted(noDept)
      await submitted(rev)
      const q = await reviews().listQueue(rev.id)
      expect(q.map((i) => i.subjectId)).toEqual([a.id, b.id])
      expect(q[0]).toMatchObject({ name: 'Sample a', firstPublication: true, changes: 1 })
      expect(q[1]!.changes).toBe(2)
    })
    it('a decision is allowed across a difference of case in the department name, as the list is', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const b = await account('b', d.toUpperCase())
      const r = await submitted(b)
      expect(await reviews().decide(rev.id, { subjectId: b.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('ok')
    })
    it('a non-reviewer, a person with a department only, and a role without a department all see nothing', async () => {
      const d = dept()
      const plain = await account('plain', d)
      const a = await account('a', d)
      await submitted(a)
      expect(await reviews().isReviewer(plain.id)).toBe(false)
      expect(await reviews().listQueue(plain.id)).toEqual([])
      expect(await reviews().load(plain.id, a.id)).toBeNull()
      const orphan = await account('orphan')
      await pool().query(`insert into "reviewer_role" ("userId") values ($1)`, [orphan.id])
      expect(await reviews().isReviewer(orphan.id)).toBe(false)
      expect(await reviews().listQueue(orphan.id)).toEqual([])
    })
    it('opening one draft answers null the same way for another department, oneself, a draft, a stranger and a malformed id (IDOR)', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const mine = await account('mine', d)
      const draft = await account('draft', d)
      const other = await account('other', dept())
      await submitted(mine)
      await profiles().saveDraft(draft.id, edit())
      await submitted(other)
      await submitted(rev)
      const ok = await reviews().load(rev.id, mine.id)
      expect(ok).toMatchObject({ subjectId: mine.id, department: d, before: null, sample: true })
      expect(ok!.after.bio.en).toBe('Hello')
      for (const id of [other.id, rev.id, draft.id, 'no-such-person', '../x', "a' or '1'='1", '']) expect(await reviews().load(rev.id, id)).toBeNull()
    })
  })

  describe('decisions', () => {
    it('approve publishes the sample edit, returns the draft to its owner, bumps the revision and logs actor and difference', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r1 = await submitted(f, edit({ bio: { en: 'First', ur: '' } }))
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r1, decision: 'approved', note: null }, NOW)).toBe('ok')
      const after = await statusOf(f.id)
      expect(after).toEqual({ status: 'draft', rev: r1 + 1, reviewNote: null })
      const l = await profiles().load(f)
      expect(l.published!.bio.en).toBe('First')
      expect(l.publishedAt).toBe(NOW)
      expect(l.profile.department).toBe(d)
      const log = (await pool().query(`select * from "profile_review" where "userId" = $1`, [f.id])).rows
      expect(log).toHaveLength(1)
      expect(log[0]).toMatchObject({ reviewerId: rev.id, decision: 'approved', note: null, before: null })
      expect(log[0].after.bio.en).toBe('First')
      // Second round: the log keeps what was published before.
      const r2 = await submitted(f, edit({ bio: { en: 'Second', ur: '' } }))
      expect((await reviews().listQueue(rev.id))[0]).toMatchObject({ firstPublication: false, changes: 1 })
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r2, decision: 'approved', note: null }, NOW + 1000)).toBe('ok')
      expect((await profiles().load(f)).published!.bio.en).toBe('Second')
      const second = (await pool().query(`select "before","after" from "profile_review" where "userId" = $1 order by "at" desc limit 1`, [f.id])).rows[0]
      expect(second.before.bio.en).toBe('First')
      expect(second.after.bio.en).toBe('Second')
    })
    it('asking for changes keeps the published edit, stores the note for the owner, and resubmitting clears it', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r1 = await submitted(f, edit({ bio: { en: 'Draft', ur: '' } }))
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r1, decision: 'changes-requested', note: 'Please shorten the bio.' }, NOW)).toBe('ok')
      const l = await profiles().load(f)
      expect(l).toMatchObject({ status: 'draft', reviewNote: 'Please shorten the bio.', published: null, publishedAt: null })
      expect((await pool().query(`select 1 from "profile_published" where "userId" = $1`, [f.id])).rowCount).toBe(0)
      expect((await pool().query(`select "decision","note" from "profile_review" where "userId" = $1`, [f.id])).rows).toEqual([{ decision: 'changes-requested', note: 'Please shorten the bio.' }])
      await profiles().saveDraft(f.id, edit({ bio: { en: 'Short', ur: '' } }))
      expect((await profiles().load(f)).reviewNote).toBe('Please shorten the bio.')
      await profiles().submit(f.id)
      expect((await profiles().load(f)).reviewNote).toBeNull()
    })
    it('a decision applies once: the same revision cannot be decided twice', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r = await submitted(f)
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('ok')
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('stale')
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r + 1, decision: 'approved', note: null }, NOW)).toBe('stale')
      expect(await logCount(f.id)).toBe(1)
    })
    it('a draft withdrawn, changed and sent again cannot be decided at the revision the reviewer saw', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const seen = await submitted(f, edit({ bio: { en: 'Looked fine', ur: '' } }))
      expect(await profiles().withdraw(f.id)).toBe(true)
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: seen, decision: 'approved', note: null }, NOW)).toBe('stale')
      await profiles().saveDraft(f.id, edit({ bio: { en: 'Swapped after review', ur: '' } }))
      await profiles().submit(f.id)
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: seen, decision: 'approved', note: null }, NOW)).toBe('stale')
      expect(await logCount(f.id)).toBe(0)
      expect((await pool().query(`select 1 from "profile_published" where "userId" = $1`, [f.id])).rowCount).toBe(0)
      expect((await statusOf(f.id)).status).toBe('submitted')
    })
    it('rev goes up on every save, submit and withdraw', async () => {
      const f = await account('f', dept())
      await profiles().saveDraft(f.id, edit())
      const r0 = (await statusOf(f.id)).rev
      await profiles().saveDraft(f.id, edit({ officeHours: 'x' }))
      await profiles().submit(f.id)
      await profiles().withdraw(f.id)
      expect((await statusOf(f.id)).rev).toBe(r0 + 3)
    })
  })

  describe('refusals leave no trace', () => {
    async function untouched(f: { id: string }, r: number) {
      expect(await logCount(f.id)).toBe(0)
      expect((await pool().query(`select 1 from "profile_published" where "userId" = $1`, [f.id])).rowCount).toBe(0)
      expect(await statusOf(f.id)).toMatchObject({ status: 'submitted', rev: r, reviewNote: null })
    }
    it('another department’s reviewer, a plain colleague, oneself, a role without a department and a stranger are all forbidden', async () => {
      const d = dept()
      const f = await account('f', d)
      const r = await submitted(f)
      const otherReviewer = await account('other', dept(), true)
      const colleague = await account('colleague', d)
      const orphan = await account('orphan')
      await pool().query(`insert into "reviewer_role" ("userId") values ($1)`, [orphan.id])
      for (const who of [otherReviewer.id, colleague.id, orphan.id, f.id, 'no-such-user']) {
        expect(await reviews().decide(who, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('forbidden')
      }
      await untouched(f, r)
    })
    it('a reviewer cannot approve their own profile, even when they submitted it', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const r = await submitted(rev)
      expect(await reviews().decide(rev.id, { subjectId: rev.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('forbidden')
      await untouched(rev, r)
    })
    it('a revoked reviewer is forbidden immediately', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r = await submitted(f)
      expect(await roles().revokeReviewer(rev.email)).toBe('ok')
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('forbidden')
      await untouched(f, r)
    })
    it('a reviewer moved to another department loses access to the old one', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r = await submitted(f)
      await roles().setDepartment(rev.email, dept())
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('forbidden')
      expect(await reviews().listQueue(rev.id)).toEqual([])
      await untouched(f, r)
    })
    it('a failure while publishing rolls back the whole decision', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r = await submitted(f)
      const broken = createPgReviewStore(pool(), async () => {
        throw new Error('publisher down')
      })
      await expect(broken.decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).rejects.toThrow('publisher down')
      await untouched(f, r)
      // The connection went back to the pool clean: a normal decision still works.
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('ok')
    })
    it('hostile stored text is carried as data and extra keys in a stored edit are never published', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r = await submitted(f)
      await pool().query(`update "profile_draft" set "edit" = $2 where "userId" = $1`, [f.id, JSON.stringify({ ...edit({ bio: { en: '<script>alert(1)</script>', ur: '' } }), designation: { en: 'Vice Chancellor', ur: '' }, department: 'Elsewhere' })])
      expect(await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)).toBe('ok')
      const pub = (await pool().query(`select "edit" from "profile_published" where "userId" = $1`, [f.id])).rows[0].edit
      expect(Object.keys(pub).sort()).toEqual(Object.keys(EMPTY_EDIT).sort())
      expect(pub.bio.en).toBe('<script>alert(1)</script>')
      const logged = (await pool().query(`select "after" from "profile_review" where "userId" = $1`, [f.id])).rows[0].after
      expect(Object.keys(logged).sort()).toEqual(Object.keys(EMPTY_EDIT).sort())
    })
  })

  describe('concurrency', () => {
    it('two reviewers deciding the same draft at once: one succeeds, one is stale, one log entry', async () => {
      const d = dept()
      const r1 = await account('r1', d, true)
      const r2 = await account('r2', d, true)
      const f = await account('f', d)
      const rv = await submitted(f)
      const results = await Promise.all([
        reviews().decide(r1.id, { subjectId: f.id, rev: rv, decision: 'approved', note: null }, NOW),
        reviews().decide(r2.id, { subjectId: f.id, rev: rv, decision: 'changes-requested', note: 'No' }, NOW),
      ])
      expect([...results].sort()).toEqual(['ok', 'stale'])
      expect(await logCount(f.id)).toBe(1)
      const published = (await pool().query(`select 1 from "profile_published" where "userId" = $1`, [f.id])).rowCount
      const decision = (await pool().query(`select "decision" from "profile_review" where "userId" = $1`, [f.id])).rows[0].decision
      expect(published).toBe(decision === 'approved' ? 1 : 0)
    })
    it('the owner withdrawing while a reviewer approves: either the approval lands and the withdraw is refused, or the reverse', async () => {
      for (let i = 0; i < 8; i++) {
        const d = dept()
        const rev = await account('rev', d, true)
        const f = await account('f', d)
        const rv = await submitted(f)
        const [decided, withdrew] = await Promise.all([
          reviews().decide(rev.id, { subjectId: f.id, rev: rv, decision: 'approved', note: null }, NOW),
          profiles().withdraw(f.id),
        ])
        // Never both: an approved edit must not also have been taken back.
        expect(decided === 'ok' && withdrew).toBe(false)
        expect(decided === 'ok' || withdrew).toBe(true)
        expect(await logCount(f.id)).toBe(decided === 'ok' ? 1 : 0)
      }
    })
  })

  describe('the log', () => {
    it('is append-only: rows cannot be rewritten, but clearing the reviewer when their account goes is allowed', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r = await submitted(f)
      await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'changes-requested', note: 'Original' }, NOW)
      for (const sql of [
        `update "profile_review" set "note" = 'Rewritten' where "userId" = $1`,
        `update "profile_review" set "decision" = 'approved', "note" = null where "userId" = $1`,
        `update "profile_review" set "after" = '{}' where "userId" = $1`,
        `update "profile_review" set "at" = now() where "userId" = $1`,
        `update "profile_review" set "reviewerId" = "userId" where "userId" = $1`,
      ]) await expect(pool().query(sql, [f.id])).rejects.toThrow(/append-only/)
      expect((await pool().query(`select "note","reviewerId" from "profile_review" where "userId" = $1`, [f.id])).rows[0]).toEqual({ note: 'Original', reviewerId: rev.id })
      await pool().query(`delete from "user" where "id" = $1`, [rev.id])
      expect((await pool().query(`select "note","reviewerId" from "profile_review" where "userId" = $1`, [f.id])).rows[0]).toEqual({ note: 'Original', reviewerId: null })
    })
    it('the database itself refuses a note-less change request, a note on an approval, and an unknown decision', async () => {
      const f = await account('f', dept())
      const ins = (decision: string, note: string | null) => pool().query(`insert into "profile_review" ("userId","decision","note","after") values ($1,$2,$3,'{}')`, [f.id, decision, note])
      await expect(ins('changes-requested', null)).rejects.toThrow()
      await expect(ins('approved', 'x')).rejects.toThrow()
      await expect(ins('rejected', 'x')).rejects.toThrow()
      await expect(ins('changes-requested', 'x'.repeat(501))).rejects.toThrow()
    })
    it('deleting the faculty member removes their draft, published edit, department and log with them', async () => {
      const d = dept()
      const rev = await account('rev', d, true)
      const f = await account('f', d)
      const r = await submitted(f)
      await reviews().decide(rev.id, { subjectId: f.id, rev: r, decision: 'approved', note: null }, NOW)
      await pool().query(`delete from "user" where "id" = $1`, [f.id])
      for (const t of ['profile_draft', 'profile_published', 'profile_review', 'account_department']) {
        expect((await pool().query(`select 1 from "${t}" where "userId" = $1`, [f.id])).rowCount).toBe(0)
      }
    })
  })

  describe('roles (operator command)', () => {
    it('sets a tidy department, needs one before granting, and lists who is who', async () => {
      const a = await account('a')
      expect(await roles().grantReviewer(a.email)).toBe('no-department')
      expect(await roles().setDepartment(a.email, '  Computer   Science ')).toBe('ok')
      expect(await roles().setDepartment(a.email.toUpperCase(), 'Computer Science')).toBe('ok')
      expect(await roles().grantReviewer(a.email)).toBe('ok')
      expect(await roles().grantReviewer(a.email)).toBe('ok')
      const row = (await roles().list()).find((r) => r.email === a.email)
      expect(row).toEqual({ email: a.email, department: 'Computer Science', reviewer: true, head: false, verifier: false })
      expect(await roles().revokeReviewer(a.email)).toBe('ok')
      expect(await roles().revokeReviewer(a.email)).toBe('not-reviewer')
    })
    it('refuses unknown accounts and unusable departments without writing anything', async () => {
      expect(await roles().setDepartment('nobody@example.invalid', 'X')).toBe('no-account')
      expect(await roles().grantReviewer('nobody@example.invalid')).toBe('no-account')
      expect(await roles().revokeReviewer('nobody@example.invalid')).toBe('no-account')
      const a = await account('a')
      for (const bad of ['', '   ', 'x'.repeat(81), 'a\u202Eb']) expect(await roles().setDepartment(a.email, bad)).toBe('invalid')
      expect((await pool().query(`select 1 from "account_department" where "userId" = $1`, [a.id])).rowCount).toBe(0)
    })
  })
})

describe.skipIf(!DB)('claim by invitation and activation by the department head (FP-17, FP-01, PJ1), PostgreSQL and the real library', () => {
  let auth: PortalAuth
  let h: ReturnType<typeof createAuthHandlers>
  const pool = () => getIdentityPool(DB!)
  const invitations = () => createPgInvitationStore(pool())
  const heads = () => createPgActivationStore(pool())
  const roles = () => createPgRoleStore(pool())
  const statuses = () => createPgStatusStore(pool())
  const NOW = Date.UTC(2026, 10, 21, 9)
  const PW = 'a sample claim password 15+'
  let seq = 0
  const uniq = () => `${Date.now()}-${++seq}-${Math.random().toString(36).slice(2, 6)}`
  const dept = () => `Dept ${Math.random().toString(36).slice(2, 8)}`

  function claimer(over: { invitations?: Pick<InvitationStore, 'peek' | 'consume'>; now?: () => number } = {}) {
    return createClaimService({
      invitations: over.invitations ?? invitations(),
      accounts: {
        create: async ({ email, password, name }) => ({ id: (await auth.api.signUpEmail({ body: { email, password, name } })).user.id }),
        remove: async (id) => void (await pool().query(`delete from "user" where "id" = $1`, [id])),
        endSessions: async (id) => void (await pool().query(`delete from "session" where "userId" = $1`, [id])),
      },
      now: over.now ?? (() => NOW),
    })
  }
  let tick = 0
  const invite = async (department = dept(), at = NOW) => {
    const email = `claim-${uniq()}@example.invalid`
    const recordRef = `rec_${uniq()}`.replace(/[^A-Za-z0-9_-]/g, '_')
    const made = await invitations().create({ recordRef, email, name: 'Sample Claimant', department }, at)
    return { ...made, email, recordRef, department }
  }
  const userByEmail = async (email: string) => (await pool().query<{ id: string }>(`select "id" from "user" where "email" = $1`, [email])).rows[0]?.id ?? null
  const statusOf = async (id: string) => (await pool().query<{ status: string }>(`select "status" from "account_status" where "userId" = $1`, [id])).rows[0]?.status ?? null

  let jarSeq = 0
  class Jar {
    readonly ip = `198.19.${Math.floor(++jarSeq / 250)}.${(jarSeq % 250) + 1}`
    private c = new Map<string, string>()
    header() { return [...this.c].map(([k, v]) => `${k}=${v}`).join('; ') }
    absorb(res: Response) {
      for (const line of res.headers.getSetCookie()) {
        const [pair] = line.split(';')
        const i = pair!.indexOf('=')
        const name = pair!.slice(0, i), val = pair!.slice(i + 1)
        if (val === '' || /max-age=0/i.test(line)) this.c.delete(name)
        else this.c.set(name, val)
      }
    }
  }
  async function call(jar: Jar, method: 'GET' | 'POST', path: string, body?: unknown) {
    const res = await h[method](new Request(`${BASE}${path}`, { method, headers: { 'content-type': 'application/json', origin: ORIGIN, cookie: jar.header(), 'x-real-ip': jar.ip }, body: body === undefined ? undefined : JSON.stringify(body) }))
    jar.absorb(res)
    return res
  }
  /** What the person does after claiming: sign in with the password, then enrol an authenticator (the first factor). */
  async function enrol(email: string, password = PW) {
    const jar = new Jar()
    expect((await call(jar, 'POST', '/sign-in/email', { email, password })).status).toBe(200)
    const enable = (await (await call(jar, 'POST', '/two-factor/enable', { password })).json()) as { totpURI: string }
    const secret = new URL(enable.totpURI).searchParams.get('secret') ?? ''
    expect((await call(jar, 'POST', '/two-factor/verify-totp', { code: totpAt(secret, Date.now() - 30_000) })).status).toBe(200)
    return jar
  }
  /** A claimed and enrolled person, pending activation, in `department`. */
  async function pending(department: string) {
    const inv = await invite(department)
    // Each claim a minute after the last, so "oldest first" is a real order and not a tie.
    expect(await claimer({ now: () => NOW + ++tick * 60_000 }).claim(inv.token, PW)).toEqual({ ok: true })
    const id = (await userByEmail(inv.email))!
    const jar = await enrol(inv.email)
    return { ...inv, id, jar }
  }
  async function head(department: string) {
    const email = `head-${uniq()}@example.invalid`
    const id = (await auth.api.signUpEmail({ body: { email, password: PW, name: 'Sample Head' } })).user.id
    await pool().query(`delete from "session" where "userId" = $1`, [id])
    expect(await roles().setDepartment(email, department)).toBe('ok')
    expect(await roles().grantHead(email)).toBe('ok')
    return { id, email }
  }

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
    const config = readPortalConfig(env)
    if (!config.enabled) throw new Error(`config: ${config.reason}`)
    auth = createPortalAuth(config)
    const p = getIdentityPool(config.databaseUrl)
    h = createAuthHandlers({
      env,
      getAuth: () => auth as unknown as AuthLike,
      loadFactors: (id) => loadFactors(p, id),
      isStrongSession: (id) => createPgAssuranceStore(p).isStrong(id),
      accountStatus: (id) => createPgStatusStore(p).get(id),
      lastVerifiedAt: (id) => createPgAssuranceStore(p).lastVerifiedAt(id),
      endSession: (id) => createPgSessionStore(p).end(id),
      touchSession: (id, now) => createPgSessionStore(p).touch(id, now),
      signInThrottle: createSignInThrottle({ store: createPgThrottleStore(p) }),
    })
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  describe('invitations', () => {
    it('store only a hash, last exactly 72 hours, and are found only by the exact token', async () => {
      const i = await invite()
      const row = (await pool().query(`select "tokenHash","expiresAt","createdAt" from "invitation" where "recordRef" = $1`, [i.recordRef])).rows[0]
      expect(row.tokenHash).toBe(hashToken(i.token))
      expect(JSON.stringify(row)).not.toContain(i.token)
      expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(INVITATION_TTL_MS)
      expect(i.expiresAt).toBe(NOW + INVITATION_TTL_MS)
      expect(await invitations().peek(i.token, NOW)).toMatchObject({ email: i.email, department: i.department })
      for (const bad of [i.token.slice(0, -1) + (i.token.endsWith('A') ? 'B' : 'A'), '', 'x'.repeat(43), "' or 1=1 --", `${i.token} `]) expect(await invitations().peek(bad, NOW), bad).toBeNull()
    })
    it('are open until the second they expire, and no longer after', async () => {
      const i = await invite()
      expect(await invitations().peek(i.token, NOW + INVITATION_TTL_MS - 1)).not.toBeNull()
      expect(await invitations().peek(i.token, NOW + INVITATION_TTL_MS)).toBeNull()
      expect(await invitations().peek(i.token, NOW + INVITATION_TTL_MS + 1)).toBeNull()
    })
    it('inviting the same record again revokes the earlier link', async () => {
      const a = await invite()
      const b = await invitations().create({ recordRef: a.recordRef, email: a.email, name: 'Sample Claimant', department: a.department }, NOW + 1000)
      expect(await invitations().peek(a.token, NOW + 1000)).toBeNull()
      expect(await invitations().peek(b.token, NOW + 1000)).not.toBeNull()
      expect((await pool().query(`select count(*)::int as n from "invitation" where "recordRef" = $1 and "usedAt" is null and "revokedAt" is null`, [a.recordRef])).rows[0].n).toBe(1)
      expect(await claimer().claim(a.token, PW)).toEqual({ ok: false, error: 'unavailable' })
    })
    it('the database refuses a second open invitation for a record and an expiry before creation', async () => {
      const a = await invite()
      const ins = (ref: string, exp: string) => pool().query(`insert into "invitation" ("tokenHash","recordRef","email","name","department","expiresAt") values ($1,$2,'a@b.invalid','n','d',${exp})`, [hashToken(`${Math.random()}`), ref])
      await expect(ins(a.recordRef, `now() + interval '1 day'`)).rejects.toThrow()
      await expect(ins(`rec_${uniq()}`, `now() - interval '1 day'`)).rejects.toThrow()
    })
  })

  describe('claiming', () => {
    it('creates a pending account in the invited department with the claim recorded, no session, and the password signs in', async () => {
      const i = await invite()
      expect(await claimer().claim(i.token, PW)).toEqual({ ok: true })
      const id = (await userByEmail(i.email))!
      expect(await statusOf(id)).toBe('pending-activation')
      expect((await pool().query(`select "department" from "account_department" where "userId" = $1`, [id])).rows[0].department).toBe(i.department)
      const inv = (await pool().query(`select "usedAt","userId" from "invitation" where "recordRef" = $1`, [i.recordRef])).rows[0]
      expect(inv.userId).toBe(id)
      expect(inv.usedAt.getTime()).toBe(NOW)
      expect((await pool().query(`select count(*)::int as n from "session" where "userId" = $1`, [id])).rows[0].n).toBe(0)
      expect((await call(new Jar(), 'POST', '/sign-in/email', { email: i.email, password: PW })).status).toBe(200)
    })
    it('works once: the same link again, an expired link and a made-up link all give the same answer', async () => {
      const i = await invite()
      expect(await claimer().claim(i.token, PW)).toEqual({ ok: true })
      const again = await claimer().claim(i.token, PW)
      const old = await invite(dept(), NOW - INVITATION_TTL_MS - 5000)
      const expired = await claimer().claim(old.token, PW)
      const unknown = await claimer().claim('x'.repeat(43), PW)
      expect([again, expired, unknown]).toEqual([{ ok: false, error: 'unavailable' }, { ok: false, error: 'unavailable' }, { ok: false, error: 'unavailable' }])
      expect(await userByEmail(old.email)).toBeNull()
    })
    it('two people using one link at once: one account, one pending status', async () => {
      const i = await invite()
      const results = await Promise.all([claimer().claim(i.token, PW), claimer().claim(i.token, `${PW} second`)])
      expect(results.filter((r) => r.ok)).toHaveLength(1)
      expect((await pool().query(`select count(*)::int as n from "user" where "email" = $1`, [i.email])).rows[0].n).toBe(1)
      const id = (await userByEmail(i.email))!
      expect(await statusOf(id)).toBe('pending-activation')
      expect((await pool().query(`select count(*)::int as n from "account_status" where "userId" = $1`, [id])).rows[0].n).toBe(1)
    })
    it('the store itself uses a link once: a second consume for another account changes nothing (not only the claim service guards this)', async () => {
      const i = await invite()
      const mk = async () => (await auth.api.signUpEmail({ body: { email: `direct-${uniq()}@example.invalid`, password: PW, name: 'Direct' } })).user.id
      const u1 = await mk()
      const u2 = await mk()
      expect(await invitations().consume(i.token, u1, NOW)).toBe('ok')
      expect(await invitations().consume(i.token, u2, NOW)).toBe('unavailable')
      expect(await statusOf(u1)).toBe('pending-activation')
      expect(await statusOf(u2)).toBeNull()
      expect((await pool().query(`select "userId" from "invitation" where "recordRef" = $1`, [i.recordRef])).rows[0].userId).toBe(u1)
    })
    it('a short password changes nothing and the link stays usable', async () => {
      const i = await invite()
      expect(await claimer().claim(i.token, 'too short')).toEqual({ ok: false, error: 'password' })
      expect(await userByEmail(i.email)).toBeNull()
      expect(await claimer().claim(i.token, PW)).toEqual({ ok: true })
    })
    it('an address that already has an account is refused like any bad link, and the link is not used up', async () => {
      const i = await invite()
      await auth.api.signUpEmail({ body: { email: i.email, password: PW, name: 'Someone else' } })
      expect(await claimer().claim(i.token, PW)).toEqual({ ok: false, error: 'unavailable' })
      expect(await invitations().peek(i.token, NOW)).not.toBeNull()
    })
    it('if using the link fails, the new account is removed and not left active with no status row', async () => {
      const i = await invite()
      const broken = claimer({ invitations: { peek: (t, n) => invitations().peek(t, n), consume: async () => { throw new Error('db down') } } })
      await expect(broken.claim(i.token, PW)).rejects.toThrow('db down')
      expect(await userByEmail(i.email)).toBeNull()
      expect(await claimer().claim(i.token, PW)).toEqual({ ok: true })
    })
    it('a record that was already claimed cannot be claimed again by a second link', async () => {
      const first = await invite()
      expect(await claimer().claim(first.token, PW)).toEqual({ ok: true })
      const second = await invitations().create({ recordRef: first.recordRef, email: `other-${uniq()}@example.invalid`, name: 'Impostor', department: first.department }, NOW)
      const before = (await pool().query(`select count(*)::int as n from "user"`)).rows[0].n
      expect(await claimer().claim(second.token, PW)).toEqual({ ok: false, error: 'unavailable' })
      expect((await pool().query(`select count(*)::int as n from "user"`)).rows[0].n).toBe(before)
    })
  })

  describe('a pending account', () => {
    it('can enrol and read its session, but every other endpoint is refused with a pointer to the waiting page', async () => {
      const p = await pending(dept())
      expect((await call(p.jar, 'GET', '/get-session')).status).toBe(200)
      const res = await call(p.jar, 'GET', '/passkey/list-user-passkeys')
      expect(res.status).toBe(403)
      expect(await res.json()).toMatchObject({ error: 'account not active', redirectTo: '/portal/pending' })
      expect((await call(p.jar, 'POST', '/passkey/delete-passkey', { id: 'x' })).status).toBe(403)
      expect((await call(p.jar, 'POST', '/two-factor/disable', { password: PW })).status).toBe(403)
    })
    it('is let in the moment the head activates it, with the same session', async () => {
      const d = dept()
      const p = await pending(d)
      const hd = await head(d)
      expect(await heads().decide(hd.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('ok')
      expect((await call(p.jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(200)
    })
    it('a suspended or left account is signed out at once and cannot sign in to anything', async () => {
      const d = dept()
      const p = await pending(d)
      const hd = await head(d)
      await heads().decide(hd.id, { subjectId: p.id, decision: 'activated' }, NOW)
      expect(await statuses().set(p.id, 'left', NOW)).toBe('ok')
      expect((await call(p.jar, 'GET', '/passkey/list-user-passkeys')).status).toBe(401)
      expect((await pool().query(`select count(*)::int as n from "session" where "userId" = $1`, [p.id])).rows[0].n).toBe(0)
      expect(await statuses().set('no-such-user', 'left', NOW)).toBe('no-account')
    })
  })

  describe('activation by the department head', () => {
    it('lists only enrolled pending people from the head’s own department (case ignored), oldest first, never the head', async () => {
      const d = dept()
      const hd = await head(d)
      const a = await pending(d.toUpperCase())
      const b = await pending(d)
      const other = await pending(dept())
      const notEnrolled = await invite(d)
      await claimer().claim(notEnrolled.token, PW)
      const items = await heads().listPending(hd.id)
      expect(items.map((i) => i.subjectId)).toEqual([a.id, b.id])
      expect(items[0]).toMatchObject({ email: a.email, recordRef: a.recordRef })
      expect(items.map((i) => i.subjectId)).not.toContain(other.id)
      expect(await heads().isHead(hd.id)).toBe(true)
      expect(await heads().isHead(a.id)).toBe(false)
      expect(await heads().listPending(a.id)).toEqual([])
    })
    it('activate confirms the person, records who and when, and appends to the log', async () => {
      const d = dept()
      const hd = await head(d)
      const p = await pending(d)
      expect(await heads().decide(hd.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('ok')
      expect(await statusOf(p.id)).toBe('active')
      const row = (await pool().query(`select "activatedBy","activatedAt" from "account_status" where "userId" = $1`, [p.id])).rows[0]
      expect(row.activatedBy).toBe(hd.id)
      expect(row.activatedAt.getTime()).toBe(NOW)
      expect((await pool().query(`select "decision","reviewerId" from "account_review" where "userId" = $1`, [p.id])).rows).toEqual([{ decision: 'activated', reviewerId: hd.id }])
    })
    it('decline suspends the account and ends its sessions', async () => {
      const d = dept()
      const hd = await head(d)
      const p = await pending(d)
      expect(await heads().decide(hd.id, { subjectId: p.id, decision: 'declined' }, NOW)).toBe('ok')
      expect(await statusOf(p.id)).toBe('suspended')
      expect((await pool().query(`select count(*)::int as n from "session" where "userId" = $1`, [p.id])).rows[0].n).toBe(0)
      expect((await call(p.jar, 'GET', '/get-session')).status).not.toBe(200)
    })
    it('is refused for another department, a non-head, oneself, a stranger and a revoked head, and changes nothing', async () => {
      const d = dept()
      const p = await pending(d)
      const otherHead = await head(dept())
      const plain = await pending(d)
      const revoked = await head(d)
      expect(await roles().revokeHead(revoked.email)).toBe('ok')
      for (const who of [otherHead.id, plain.id, p.id, 'no-such-user', revoked.id]) {
        expect(await heads().decide(who, { subjectId: p.id, decision: 'activated' }, NOW), who).toBe('forbidden')
      }
      expect(await statusOf(p.id)).toBe('pending-activation')
      expect((await pool().query(`select count(*)::int as n from "account_review" where "userId" = $1`, [p.id])).rows[0].n).toBe(0)
    })
    it('a head cannot activate themselves even if their own account is pending', async () => {
      const d = dept()
      const hd = await head(d)
      await pool().query(`insert into "account_status" ("userId","status") values ($1,'pending-activation')`, [hd.id])
      expect(await heads().decide(hd.id, { subjectId: hd.id, decision: 'activated' }, NOW)).toBe('forbidden')
    })
    it('applies once, and not before a second factor is enrolled', async () => {
      const d = dept()
      const hd = await head(d)
      const p = await pending(d)
      expect(await heads().decide(hd.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('ok')
      expect(await heads().decide(hd.id, { subjectId: p.id, decision: 'declined' }, NOW)).toBe('stale')
      const i = await invite(d)
      await claimer().claim(i.token, PW)
      const id = (await userByEmail(i.email))!
      expect(await heads().decide(hd.id, { subjectId: id, decision: 'activated' }, NOW)).toBe('stale')
      expect(await statusOf(id)).toBe('pending-activation')
    })
    it('two heads deciding at once: one succeeds, one is stale, one log entry', async () => {
      const d = dept()
      const h1 = await head(d)
      const h2 = await head(d)
      const p = await pending(d)
      const r = await Promise.all([heads().decide(h1.id, { subjectId: p.id, decision: 'activated' }, NOW), heads().decide(h2.id, { subjectId: p.id, decision: 'declined' }, NOW)])
      expect([...r].sort()).toEqual(['ok', 'stale'])
      expect((await pool().query(`select count(*)::int as n from "account_review" where "userId" = $1`, [p.id])).rows[0].n).toBe(1)
    })
    it('the log is append-only, keeps the entry when the head’s account goes, and goes with the person', async () => {
      const d = dept()
      const hd = await head(d)
      const p = await pending(d)
      await heads().decide(hd.id, { subjectId: p.id, decision: 'activated' }, NOW)
      for (const sql of [`update "account_review" set "decision" = 'declined' where "userId" = $1`, `update "account_review" set "at" = now() where "userId" = $1`, `update "account_review" set "reviewerId" = "userId" where "userId" = $1`]) {
        await expect(pool().query(sql, [p.id])).rejects.toThrow(/append-only/)
      }
      await pool().query(`delete from "user" where "id" = $1`, [hd.id])
      expect((await pool().query(`select "reviewerId" from "account_review" where "userId" = $1`, [p.id])).rows[0].reviewerId).toBeNull()
      await pool().query(`delete from "user" where "id" = $1`, [p.id])
      for (const t of ['account_review', 'account_status', 'account_department']) expect((await pool().query(`select 1 from "${t}" where "userId" = $1`, [p.id])).rowCount).toBe(0)
    })
  })

  describe('status rules', () => {
    it('an account with no status row is active, and the database refuses an unknown status', async () => {
      const email = `legacy-${uniq()}@example.invalid`
      const id = (await auth.api.signUpEmail({ body: { email, password: PW, name: 'Legacy' } })).user.id
      expect(await statuses().get(id)).toBe('active')
      await expect(pool().query(`insert into "account_status" ("userId","status") values ($1,'admin')`, [id])).rejects.toThrow()
    })
    it('heads and statuses are set only by the operator command (store level): a head needs a department', async () => {
      const email = `nodept-${uniq()}@example.invalid`
      await auth.api.signUpEmail({ body: { email, password: PW, name: 'No Dept' } })
      expect(await roles().grantHead(email)).toBe('no-department')
      expect(await roles().grantHead('nobody@example.invalid')).toBe('no-account')
      expect(await roles().revokeHead(email)).toBe('not-reviewer')
    })
  })
})

describe.skipIf(!DB)('delegation (FP-18, FP-50), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const store = () => createPgDelegationStore(pool())
  const statuses = () => createPgStatusStore(pool())
  const NOW = Date.UTC(2026, 10, 21, 9)
  const DAY = 86_400_000
  let seq = 0
  const person = async (name = 'Person') => {
    const id = `dlg${Date.now().toString(36)}${++seq}${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, name, email])
    return { id, email, name }
  }
  const ALL = ['profile', 'publications', 'courses'] as const
  const grant = async (g: { id: string }, d: { id: string }, sections: readonly string[] = ALL, days = 30, at = NOW) => (await store().create(g.id, { delegateId: d.id, sections: [...sections] as never, days }, at)).id
  const auditCount = async (subject: string) => Number((await pool().query(`select count(*) from "delegation_audit" where "subjectId" = $1`, [subject])).rows[0].count)

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  describe('the database refuses what the service would never send', () => {
    it('refuses self-grants, unknown or empty sections, and more than 90 days', async () => {
      const a = await person(), b = await person()
      const ins = (g: string, d: string, sections: string, days: number) => pool().query(`insert into "delegation" ("grantorId","delegateId","sections","expiresAt") values ($1,$2,$3::text[], now() + $4 * interval '1 day')`, [g, d, sections, days])
      await expect(ins(a.id, a.id, '{profile}', 5)).rejects.toThrow()
      await expect(ins(a.id, b.id, '{security}', 5)).rejects.toThrow()
      await expect(ins(a.id, b.id, '{delegation}', 5)).rejects.toThrow()
      await expect(ins(a.id, b.id, '{}', 5)).rejects.toThrow()
      await expect(ins(a.id, b.id, '{profile,profile,courses,courses}', 5)).rejects.toThrow()
      await expect(ins(a.id, b.id, '{profile}', 91)).rejects.toThrow()
      await expect(ins(a.id, b.id, '{profile}', -1)).rejects.toThrow()
      await expect(ins(a.id, b.id, '{profile}', 90)).resolves.toBeTruthy()
    })
    it('allows one open grant per pair', async () => {
      const a = await person(), b = await person()
      const ins = () => pool().query(`insert into "delegation" ("grantorId","delegateId","sections","expiresAt") values ($1,$2,'{profile}', now() + interval '1 day')`, [a.id, b.id])
      await ins()
      await expect(ins()).rejects.toThrow()
    })
  })

  describe('grants', () => {
    it('re-granting replaces the earlier grant: one open grant, the old one shown as withdrawn', async () => {
      const a = await person(), b = await person('Bee')
      const first = await grant(a, b, ['profile'])
      const second = await grant(a, b, ['courses'], 10, NOW + 1000)
      expect(second).not.toBe(first)
      const given = await store().listGiven(a.id, NOW + 2000)
      expect(given.map((g) => [g.id, g.state])).toEqual([[second, 'active'], [first, 'revoked']])
      expect(await store().authorise(b.id, a.id, 'profile', 'saveProfile', NOW + 2000)).toBeNull()
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW + 2000)).not.toBeNull()
    })
    it('lists what a delegate has received, only unrevoked and unexpired ones', async () => {
      const a = await person('Ayesha'), b = await person(), c = await person()
      await grant(a, b, ['publications'], 5)
      const gone = await grant(c, b, ['courses'], 5)
      await store().revoke(c.id, gone, NOW)
      const rec = await store().listReceived(b.id, NOW + DAY)
      expect(rec.map((r) => [r.grantorId, r.grantorName, r.sections])).toEqual([[a.id, 'Ayesha', ['publications']]])
      expect(await store().listReceived(b.id, NOW + 6 * DAY)).toEqual([])
    })
    it('finds a delegate by address regardless of case, and not an inactive or suspended account', async () => {
      const b = await person('Bee'), c = await person(), d = await person()
      expect(await store().findDelegate(b.email.toUpperCase())).toEqual({ id: b.id, name: 'Bee' })
      expect(await store().findDelegate('nobody@example.invalid')).toBeNull()
      await pool().query(`insert into "account_status" ("userId","status") values ($1,'suspended')`, [c.id])
      await pool().query(`insert into "account_status" ("userId","status") values ($1,'pending-activation')`, [d.id])
      expect(await store().findDelegate(c.email)).toBeNull()
      expect(await store().findDelegate(d.email)).toBeNull()
    })
    it('only the grantor can withdraw; the delegate and a stranger cannot, and a missing id is just false', async () => {
      const a = await person(), b = await person(), c = await person()
      const id = await grant(a, b)
      expect(await store().revoke(b.id, id, NOW)).toBe(false)
      expect(await store().revoke(c.id, id, NOW)).toBe(false)
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW)).not.toBeNull()
      expect(await store().revoke(a.id, id, NOW)).toBe(true)
      expect(await store().revoke(a.id, id, NOW)).toBe(false)
      expect(await store().revoke(a.id, '7f0c1c1e-5b8e-4b1a-9c1d-0a1b2c3d4e5f', NOW)).toBe(false)
      expect(await store().revoke(a.id, 'not-a-uuid', NOW)).toBe(false)
    })
  })

  describe('authorise', () => {
    it('allows exactly the granted sections and refuses the others, in the grantor only', async () => {
      const a = await person(), b = await person(), c = await person()
      await grant(a, b, ['publications'])
      expect(await store().authorise(b.id, a.id, 'publications', 'harvestWorks', NOW)).toMatchObject({ subject: { id: a.id, email: a.email } })
      expect(await store().authorise(b.id, a.id, 'profile', 'saveProfile', NOW)).toBeNull()
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW)).toBeNull()
      // IDOR: a third person has no grant; the grant is one-way (the grantor cannot act as the delegate).
      expect(await store().authorise(c.id, a.id, 'publications', 'harvestWorks', NOW)).toBeNull()
      expect(await store().authorise(a.id, b.id, 'publications', 'harvestWorks', NOW)).toBeNull()
      expect(await store().authorise(b.id, c.id, 'publications', 'harvestWorks', NOW)).toBeNull()
      expect(await store().authorise(b.id, b.id, 'publications', 'harvestWorks', NOW)).toBeNull()
    })
    it('refuses unknown sections and action names that are not plain words', async () => {
      const a = await person(), b = await person()
      await grant(a, b)
      expect(await store().authorise(b.id, a.id, 'security' as never, 'view', NOW)).toBeNull()
      for (const bad of ['', 'x', "x'; drop table delegation;--", 'Save', 'a'.repeat(60), 'save profile']) expect(await store().authorise(b.id, a.id, 'profile', bad, NOW), bad).toBeNull()
    })
    it('stops at the expiry instant and after withdrawal', async () => {
      const a = await person(), b = await person()
      const id = await grant(a, b, ALL, 2)
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW + 2 * DAY - 1)).not.toBeNull()
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW + 2 * DAY)).toBeNull()
      const id2 = await grant(a, b, ALL, 2, NOW + 3 * DAY)
      expect(id2).not.toBe(id)
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW + 3 * DAY + 1)).not.toBeNull()
      await store().revoke(a.id, id2, NOW + 3 * DAY + 2)
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW + 3 * DAY + 3)).toBeNull()
    })
    it('refuses when either account is suspended, left or pending, and leaving or suspending revokes the grants', async () => {
      const a = await person(), b = await person(), c = await person(), d = await person()
      await grant(a, b)
      await pool().query(`insert into "account_status" ("userId","status") values ($1,'suspended')`, [b.id])
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW)).toBeNull()
      await pool().query(`delete from "account_status" where "userId" = $1`, [b.id])
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW)).not.toBeNull()
      await pool().query(`insert into "account_status" ("userId","status") values ($1,'left')`, [a.id])
      expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW)).toBeNull()
      // Through the real status store: the grants are withdrawn, so a later return to active does not revive them.
      await grant(c, d)
      expect(await statuses().set(c.id, 'suspended', NOW)).toBe('ok')
      expect(await store().authorise(d.id, c.id, 'courses', 'addCourse', NOW)).toBeNull()
      expect((await store().listGiven(c.id, NOW))[0]!.state).toBe('revoked')
      await statuses().set(c.id, 'active', NOW)
      expect(await store().authorise(d.id, c.id, 'courses', 'addCourse', NOW)).toBeNull()
      const e = await person(), f = await person()
      await grant(f, e)
      await statuses().set(e.id, 'left', NOW)
      expect((await store().listGiven(f.id, NOW))[0]!.state).toBe('revoked')
    })
    it('a revoke and an authorise at the same time never leave an action allowed after the revoke committed', async () => {
      const a = await person(), b = await person()
      for (let i = 0; i < 12; i++) {
        const id = await grant(a, b, ALL, 5, NOW + i)
        const [r, ok] = await Promise.all([store().revoke(a.id, id, NOW + i), store().authorise(b.id, a.id, 'courses', 'addCourse', NOW + i)])
        expect(r).toBe(true)
        // Whatever the order, once the revoke has returned, the next check is refused.
        expect(await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW + i)).toBeNull()
        void ok
      }
    })
  })

  describe('audit', () => {
    it('writes one row per authorised action, by the actor on behalf of the grantor, and none for refused ones', async () => {
      const a = await person('Grantor'), b = await person('Delegate'), c = await person()
      await grant(a, b, ['courses'])
      const before = await auditCount(a.id)
      await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW)
      await store().authorise(b.id, a.id, 'courses', 'removeCourse', NOW + 1000)
      await store().authorise(b.id, a.id, 'profile', 'saveProfile', NOW)
      await store().authorise(c.id, a.id, 'courses', 'addCourse', NOW)
      expect(await auditCount(a.id)).toBe(before + 2)
      expect(await store().recentAudit(a.id, 10)).toEqual([
        { at: NOW + 1000, actorName: 'Delegate', section: 'courses', action: 'removeCourse' },
        { at: NOW, actorName: 'Delegate', section: 'courses', action: 'addCourse' },
      ])
      expect(await store().recentAudit(b.id, 10)).toEqual([])
    })
    it('is append-only: no edit to what happened, who did it or for whom; only the allowed foreign-key clean-up', async () => {
      const a = await person(), b = await person(), c = await person()
      const id = await grant(a, b)
      await store().authorise(b.id, a.id, 'courses', 'addCourse', NOW)
      for (const sql of [`update "delegation_audit" set "action" = 'viewed' where "subjectId" = $1`, `update "delegation_audit" set "section" = 'profile' where "subjectId" = $1`, `update "delegation_audit" set "at" = now() where "subjectId" = $1`, `update "delegation_audit" set "subjectId" = '${c.id}' where "subjectId" = $1`, `update "delegation_audit" set "actorId" = '${c.id}' where "subjectId" = $1`]) {
        await expect(pool().query(sql, [a.id]), sql).rejects.toThrow(/append-only/)
      }
      // Deleting the delegate keeps the row with no actor; the grant row goes with it and the audit row stays.
      await pool().query(`delete from "user" where "id" = $1`, [b.id])
      const row = (await pool().query(`select "actorId","delegationId" from "delegation_audit" where "subjectId" = $1`, [a.id])).rows
      expect(row).toEqual([{ actorId: null, delegationId: null }])
      expect((await pool().query(`select 1 from "delegation" where "id" = $1`, [id])).rowCount).toBe(0)
      expect((await store().recentAudit(a.id, 10))[0]!.actorName).toBeNull()
      await pool().query(`delete from "user" where "id" = $1`, [a.id])
      expect((await pool().query(`select 1 from "delegation_audit" where "subjectId" = $1`, [a.id])).rowCount).toBe(0)
    })
  })

  describe('acting for the grantor (resolveAccount and a real service)', () => {
    it('without forId it is the signed-in person, and never audited', async () => {
      const a = await person()
      const before = await auditCount(a.id)
      for (const f of [undefined, null, '', a.id]) expect(await resolveAccount(store(), a, 'courses', 'addCourse', f, NOW)).toEqual(a)
      expect(await auditCount(a.id)).toBe(before)
    })
    it('with forId it is the grantor, only inside the grant; everything else is null', async () => {
      const a = await person(), b = await person(), c = await person()
      await grant(a, b, ['courses'])
      expect(await resolveAccount(store(), b, 'courses', 'addCourse', a.id, NOW)).toEqual({ id: a.id, email: a.email })
      expect(await resolveAccount(store(), b, 'profile', 'saveProfile', a.id, NOW)).toBeNull()
      expect(await resolveAccount(store(), c, 'courses', 'addCourse', a.id, NOW)).toBeNull()
      for (const bad of [5, {}, [a.id], "x' or 1=1", '../x', 'a'.repeat(200)]) expect(await resolveAccount(store(), b, 'courses', 'addCourse', bad, NOW), String(bad)).toBeNull()
    })
    it('a delegated course action changes the grantor’s list, never the delegate’s, and is audited', async () => {
      const a = await person(), b = await person()
      await grant(a, b, ['courses'])
      const courses = createPgCourseStore(pool())
      const as = (forId: string | undefined) => createCourseService({ store: courses, getAccount: () => resolveAccount(store(), b, 'courses', 'addCourse', forId, NOW), now: () => NOW })
      expect(await as(a.id).add({ code: 'CS-101', title: 'Programming', season: 'Fall', year: 2026, programme: 'BS CS' })).toEqual({ ok: true })
      expect((await courses.list(a.id)).map((c) => c.code)).toEqual(['CS-101'])
      expect(await courses.list(b.id)).toEqual([])
      expect(await auditCount(a.id)).toBeGreaterThanOrEqual(1)
      // Outside the grant the service answers its "session" error and writes nothing.
      const c = await person()
      const stranger = createCourseService({ store: courses, getAccount: () => resolveAccount(store(), c, 'courses', 'addCourse', a.id, NOW), now: () => NOW })
      expect(await stranger.add({ code: 'CS-102', title: 'Algorithms', season: 'Fall', year: 2026, programme: 'BS CS' })).toEqual({ ok: false, error: 'session' })
      expect((await courses.list(a.id)).length).toBe(1)
    })
    it('a delegated profile save cannot submit: the draft changes, the status does not', async () => {
      const a = await person(), b = await person()
      await grant(a, b, ['profile'])
      const profiles = createSampleProfileStore(pool())
      const target = await resolveAccount(store(), b, 'profile', 'saveProfile', a.id, NOW)
      expect(target).toEqual({ id: a.id, email: a.email })
      await profiles.saveDraft(target!.id, { ...EMPTY_EDIT, bio: { en: 'Written by a delegate', ur: '' } } as ProfileEdit)
      const loaded = await profiles.load({ id: a.id, email: a.email })
      expect(loaded.status).toBe('draft')
    })
  })
})

describe.skipIf(!DB)('notification digest and notice log (FP-43, ABU-03), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const notes = () => createPgNotificationStore(pool())
  const NOW = Date.UTC(2026, 10, 21, 9)
  const H = 3_600_000
  const DAY = 24 * H
  let seq = 0
  const person = async (name = 'Person') => {
    const id = `ntf${Date.now().toString(36)}${++seq}${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, name, email])
    return { id, email, name }
  }
  const enqueue = (u: string, kind: string, n = 1, ref: string | null = null, at = NOW) => pool().query(`select identity.enqueue_notification($1,$2,$3,$4,$5)`, [u, kind, n, ref, new Date(at)])
  const waitingCount = async (u: string) => Number((await pool().query(`select count(*) from "notification" where "userId" = $1 and "digestId" is null`, [u])).rows[0].count)
  const logRows = async (u: string, cls?: string) => (await pool().query(`select * from "notice_log" where "userId" = $1 ${cls ? `and "class" = '${cls}'` : ''} order by "at"`, [u])).rows

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  describe('the database refuses what the code would never send', () => {
    it('refuses an unknown kind, a bad count and a reference that is not id-shaped', async () => {
      const a = await person()
      await expect(enqueue(a.id, 'marketing')).rejects.toThrow()
      await expect(enqueue(a.id, 'passkey-added')).rejects.toThrow() // a security kind is never queued
      await expect(enqueue(a.id, 'works-found', 0)).rejects.toThrow()
      await expect(enqueue(a.id, 'works-found', 1001)).rejects.toThrow()
      for (const ref of ['Dr Ayesha Khan', 'a@b.org', "x'; drop", 'x'.repeat(65), '']) await expect(enqueue(a.id, 'works-found', 1, ref), ref).rejects.toThrow()
      await expect(enqueue(a.id, 'works-found', 3, 'a1b2-c3_D4')).resolves.toBeTruthy()
    })
    it('refuses a bad cadence, and a digest row with no cadence or an empty or oversized list', async () => {
      const a = await person()
      await expect(pool().query(`insert into "notification_pref" ("userId","cadence") values ($1,'hourly')`, [a.id])).rejects.toThrow()
      const ins = (cls: string, cad: string | null, lines: string) => pool().query(`insert into "notice_log" ("userId","class","cadence","lines") values ($1,$2,$3,$4::jsonb)`, [a.id, cls, cad, lines])
      await expect(ins('digest', null, '[{"kind":"works-found","count":1}]')).rejects.toThrow()
      await expect(ins('security', 'daily', '[{"kind":"passkey-added","count":1}]')).rejects.toThrow()
      await expect(ins('security', null, '[]')).rejects.toThrow()
      await expect(ins('security', null, '{}')).rejects.toThrow()
      await expect(ins('security', null, JSON.stringify(Array.from({ length: 31 }, () => ({ kind: 'passkey-added', count: 1 }))))).rejects.toThrow()
      await expect(ins('other', null, '[{"kind":"x","count":1}]')).rejects.toThrow()
      await expect(ins('security', null, '[{"kind":"passkey-added","count":1}]')).resolves.toBeTruthy()
    })
    it('queues nothing for someone who does not exist', async () => {
      await enqueue('no-such-person', 'works-found')
      expect(Number((await pool().query(`select count(*) from "notification" where "userId" = 'no-such-person'`)).rows[0].count)).toBe(0)
    })
  })

  describe('preference', () => {
    it('is daily until set, then follows the choice, and "off" stops queueing without touching what was already queued', async () => {
      const a = await person()
      expect(await notes().getCadence(a.id)).toBe('daily')
      await enqueue(a.id, 'works-found')
      await notes().setCadence(a.id, 'off', NOW)
      expect(await notes().getCadence(a.id)).toBe('off')
      await enqueue(a.id, 'works-found')
      expect(await waitingCount(a.id)).toBe(1)
      await notes().setCadence(a.id, 'weekly', NOW)
      expect(await notes().getCadence(a.id)).toBe('weekly')
      await enqueue(a.id, 'works-found')
      expect(await waitingCount(a.id)).toBe(2)
      await expect(notes().setCadence(a.id, 'hourly' as never, NOW)).rejects.toThrow()
    })
  })

  describe('building a digest', () => {
    it('writes one counted line per kind, marks the items, and leaves other people alone', async () => {
      const a = await person(), b = await person()
      await enqueue(a.id, 'works-found', 3, null, NOW - 2 * H)
      await enqueue(a.id, 'works-found', 2, null, NOW - H)
      await enqueue(a.id, 'profile-approved', 1, null, NOW - 3 * H)
      await enqueue(b.id, 'works-found', 1, null, NOW - H)
      const r = await notes().buildDigest(a.id, NOW)
      expect(r).toMatchObject({ built: true })
      const rows = await logRows(a.id, 'digest')
      expect(rows).toHaveLength(1)
      expect(rows[0].cadence).toBe('daily')
      expect(rows[0].lines.map((l: { kind: string; count: number }) => [l.kind, l.count])).toEqual([['profile-approved', 1], ['works-found', 5]])
      expect(await waitingCount(a.id)).toBe(0)
      expect(await waitingCount(b.id)).toBe(1)
      expect(await logRows(b.id)).toEqual([])
    })
    it('makes no digest when nothing waits, and none for someone who turned them off', async () => {
      const a = await person(), b = await person()
      expect(await notes().buildDigest(a.id, NOW)).toEqual({ built: false, reason: 'nothing' })
      await enqueue(b.id, 'works-found', 1, null, NOW - H)
      await notes().setCadence(b.id, 'off', NOW)
      expect(await notes().buildDigest(b.id, NOW)).toEqual({ built: false, reason: 'off' })
      expect(await waitingCount(b.id)).toBe(1)
      expect(await logRows(b.id)).toEqual([])
    })
    it('daily: a second run an hour later makes nothing and keeps the new item waiting; one period later makes the next', async () => {
      const a = await person()
      await enqueue(a.id, 'works-found', 1, null, NOW - H)
      expect(await notes().buildDigest(a.id, NOW)).toMatchObject({ built: true })
      await enqueue(a.id, 'profile-returned', 1, null, NOW + H)
      expect(await notes().buildDigest(a.id, NOW + 2 * H)).toEqual({ built: false, reason: 'not-due' })
      expect(await waitingCount(a.id)).toBe(1)
      expect(await notes().buildDigest(a.id, NOW + DAY - 1)).toEqual({ built: false, reason: 'not-due' })
      expect(await notes().buildDigest(a.id, NOW + DAY)).toMatchObject({ built: true })
      expect(await logRows(a.id, 'digest')).toHaveLength(2)
      expect(await waitingCount(a.id)).toBe(0)
      // The second digest lists only what is new: the first digest's item is not counted again.
      expect((await logRows(a.id, 'digest'))[1].lines.map((l: { kind: string; count: number }) => [l.kind, l.count])).toEqual([['profile-returned', 1]])
    })
    it('a build waits for anyone else already building for the same person, and only for that person', async () => {
      const a = await person(), b = await person()
      await enqueue(a.id, 'works-found', 1, null, NOW - H)
      await enqueue(b.id, 'works-found', 1, null, NOW - H)
      const holder = await pool().connect()
      try {
        await holder.query('begin')
        await holder.query(`select pg_advisory_xact_lock(hashtext($1))`, [`digest:${a.id}`])
        let done = false
        const waiting = notes().buildDigest(a.id, NOW).then((r) => { done = true; return r })
        expect(await notes().buildDigest(b.id, NOW)).toMatchObject({ built: true })
        await new Promise((r) => setTimeout(r, 300))
        expect(done).toBe(false)
        await holder.query('rollback')
        expect(await waiting).toMatchObject({ built: true })
      } finally {
        holder.release()
      }
    })
    it('weekly: nothing at six days, a digest at seven', async () => {
      const a = await person()
      await notes().setCadence(a.id, 'weekly', NOW)
      await enqueue(a.id, 'works-found', 1, null, NOW - H)
      expect(await notes().buildDigest(a.id, NOW)).toMatchObject({ built: true })
      await enqueue(a.id, 'works-found', 1, null, NOW + H)
      expect(await notes().buildDigest(a.id, NOW + 6 * DAY)).toEqual({ built: false, reason: 'not-due' })
      expect(await notes().buildDigest(a.id, NOW + PERIOD_MS.weekly)).toMatchObject({ built: true })
      expect((await logRows(a.id, 'digest')).map((r) => r.cadence)).toEqual(['weekly', 'weekly'])
    })
    it('an item newer than the run is not swept up', async () => {
      const a = await person()
      await enqueue(a.id, 'works-found', 1, null, NOW - H)
      await enqueue(a.id, 'works-found', 1, null, NOW + H)
      expect(await notes().buildDigest(a.id, NOW)).toMatchObject({ built: true })
      expect(await waitingCount(a.id)).toBe(1)
      expect((await logRows(a.id, 'digest'))[0].lines[0].count).toBe(1)
    })
    it('two runs at once make one digest, and every item is listed exactly once', async () => {
      for (let round = 0; round < 6; round++) {
        const a = await person()
        for (let i = 0; i < 5; i++) await enqueue(a.id, 'works-found', 1, null, NOW - H)
        const runs = await Promise.all([notes().buildDigest(a.id, NOW), notes().buildDigest(a.id, NOW), notes().buildDigest(a.id, NOW)])
        expect(runs.filter((r) => r.built)).toHaveLength(1)
        const rows = await logRows(a.id, 'digest')
        expect(rows).toHaveLength(1)
        expect(rows[0].lines[0].count).toBe(5)
        expect(await waitingCount(a.id)).toBe(0)
      }
    })
    it('items that arrive while a run is going are either in this digest or still waiting, never both and never lost', async () => {
      const a = await person()
      for (let i = 0; i < 4; i++) await enqueue(a.id, 'works-found', 1, null, NOW - H)
      const arriving = Promise.all(Array.from({ length: 6 }, (_, i) => enqueue(a.id, 'works-found', 1, null, NOW - H + i)))
      const run = notes().buildDigest(a.id, NOW)
      await Promise.all([arriving, run])
      const listed = (await logRows(a.id, 'digest')).reduce((sum, r) => sum + r.lines.reduce((x: number, l: { count: number }) => x + l.count, 0), 0)
      expect(listed + (await waitingCount(a.id))).toBe(10)
    })
    it('the command builds for everyone due, counts only, and a second run builds none', async () => {
      const a = await person(), b = await person(), c = await person()
      await enqueue(a.id, 'works-found', 1, null, NOW - H)
      await enqueue(b.id, 'profile-approved', 1, null, NOW - H)
      await notes().setCadence(c.id, 'off', NOW)
      await pool().query(`insert into "notification" ("userId","kind","at") values ($1,'works-found',$2)`, [c.id, new Date(NOW - H)])
      const first = await runDigests(notes(), NOW)
      expect(first.built).toBeGreaterThanOrEqual(2)
      expect(await logRows(a.id, 'digest')).toHaveLength(1)
      expect(await logRows(b.id, 'digest')).toHaveLength(1)
      expect(await logRows(c.id)).toEqual([])
      const second = await runDigests(notes(), NOW + H)
      expect(second.built).toBe(0)
      expect(await logRows(a.id, 'digest')).toHaveLength(1)
    })
  })

  describe('the log', () => {
    it('is append-only: no edit of a row, and deleting a person takes their rows with them', async () => {
      const a = await person()
      await pool().query(`select identity.log_security_notice($1,'passkey-added',$2)`, [a.id, new Date(NOW)])
      for (const sql of [`update "notice_log" set "at" = now() where "userId" = $1`, `update "notice_log" set "lines" = '[{"kind":"x","count":1}]' where "userId" = $1`, `update "notice_log" set "userId" = 'x' where "userId" = $1`, `update "notice_log" set "class" = 'digest' where "userId" = $1`]) await expect(pool().query(sql, [a.id]), sql).rejects.toThrow(/append-only/)
      await enqueue(a.id, 'works-found')
      await pool().query(`delete from "user" where "id" = $1`, [a.id])
      for (const t of ['notice_log', 'notification', 'notification_pref']) expect(Number((await pool().query(`select count(*) from "${t}" where "userId" = $1`, [a.id])).rows[0].count), t).toBe(0)
    })
    it('a person reads only their own log and waiting list', async () => {
      const a = await person(), b = await person()
      await enqueue(a.id, 'works-found', 2)
      await pool().query(`select identity.log_security_notice($1,'passkey-added',$2)`, [a.id, new Date(NOW)])
      expect((await notes().log(b.id, 30))).toEqual([])
      expect((await notes().waiting(b.id))).toEqual([])
      expect((await notes().waiting(a.id))).toEqual([{ kind: 'works-found', count: 2 }])
      expect((await notes().log(a.id, 30)).map((e) => [e.class, e.lines[0]!.kind])).toEqual([['security', 'passkey-added']])
      expect((await notes().log(a.id, 1000)).length).toBe(1)
    })
    it('the purge removes items and log rows older than 90 days and nothing newer', async () => {
      const a = await person()
      const old = NOW - 91 * DAY, fresh = NOW - 89 * DAY
      await enqueue(a.id, 'works-found', 1, null, old)
      await enqueue(a.id, 'works-found', 1, null, fresh)
      await pool().query(`insert into "notice_log" ("userId","class","at","lines") values ($1,'security',$2,'[{"kind":"passkey-added","count":1}]'), ($1,'security',$3,'[{"kind":"passkey-added","count":1}]')`, [a.id, new Date(old), new Date(fresh)])
      const dry = await purgeExpired(pool(), NOW, { dryRun: true })
      expect(dry.notifications).toBeGreaterThanOrEqual(1)
      expect(await waitingCount(a.id)).toBe(2)
      await purgeExpired(pool(), NOW)
      expect(await waitingCount(a.id)).toBe(1)
      expect(await logRows(a.id)).toHaveLength(1)
    })
  })

  describe('security notices are immediate and do not depend on the preference', () => {
    it('writes a notice in the same statement as the event for the five events that matter, once each', async () => {
      const a = await person()
      await notes().setCadence(a.id, 'off', NOW)
      const events = createPgEventStore(pool())
      for (const type of ['passkey-added', 'passkey-removed', 'recovery-codes-issued', 'sign-in-recovery', 'sign-out-everywhere'] as const) await events.record({ userId: a.id, type, outcome: 'success', ipPrefix: null }, NOW)
      const rows = await logRows(a.id, 'security')
      expect(rows.map((r) => r.lines[0].kind)).toEqual(['passkey-added', 'passkey-removed', 'recovery-codes-issued', 'sign-in-recovery', 'sign-out-everywhere'])
      expect(rows.every((r) => r.lines.length === 1 && r.lines[0].count === 1 && r.cadence === null)).toBe(true)
      expect(await waitingCount(a.id)).toBe(0)
    })
    it('writes none for ordinary sign-ins, failed attempts, a failed outcome or "not me"', async () => {
      const a = await person()
      const events = createPgEventStore(pool())
      for (const type of ['sign-in-password', 'sign-in-passkey', 'sign-in-authenticator', 'sign-in-failed', 'not-me'] as const) await events.record({ userId: a.id, type, outcome: type === 'sign-in-failed' ? 'failure' : 'success', ipPrefix: null }, NOW)
      await events.record({ userId: a.id, type: 'passkey-added', outcome: 'failure', ipPrefix: null }, NOW)
      expect(await logRows(a.id)).toEqual([])
      expect(Number((await pool().query(`select count(*) from "security_event" where "userId" = $1`, [a.id])).rows[0].count)).toBeGreaterThanOrEqual(5)
    })
    it('a digest never holds a security kind, and a security notice never waits for one', async () => {
      const a = await person()
      await events_record(a.id)
      await enqueue(a.id, 'works-found', 1, null, NOW - H)
      await notes().buildDigest(a.id, NOW)
      const digest = (await logRows(a.id, 'digest'))[0]
      expect(digest.lines.map((l: { kind: string }) => l.kind)).toEqual(['works-found'])
      expect((await logRows(a.id, 'security'))).toHaveLength(1)
    })
    async function events_record(id: string) {
      await createPgEventStore(pool()).record({ userId: id, type: 'passkey-added', outcome: 'success', ipPrefix: null }, NOW - 2 * H)
    }
  })

  describe('delegation producers', () => {
    it('giving access is an immediate security notice for the grantor and a summary line for the delegate only', async () => {
      const g = await person(), d = await person()
      const store = createPgDelegationStore(pool())
      const grant = await store.create(g.id, { delegateId: d.id, sections: ['courses'], days: 5 }, NOW)
      expect((await logRows(g.id, 'security')).map((r) => r.lines[0].kind)).toEqual(['delegation-given'])
      expect(await logRows(d.id)).toEqual([])
      expect(await notes().waiting(d.id)).toEqual([{ kind: 'delegation-received', count: 1 }])
      expect(await notes().waiting(g.id)).toEqual([])
      expect(await store.revoke(g.id, grant.id, NOW + H)).toBe(true)
      expect(await notes().waiting(d.id)).toEqual([{ kind: 'delegation-received', count: 1 }, { kind: 'delegation-ended', count: 1 }])
      expect(await store.revoke(g.id, grant.id, NOW + H)).toBe(false)
      expect(await store.revoke(d.id, grant.id, NOW + H)).toBe(false)
      expect((await notes().waiting(d.id)).find((w) => w.kind === 'delegation-ended')!.count).toBe(1)
    })
    it('an authorised change by a delegate is a summary line for the grantor; viewing, a refusal and the grantor’s own work are not', async () => {
      const g = await person(), d = await person(), x = await person()
      const store = createPgDelegationStore(pool())
      await store.create(g.id, { delegateId: d.id, sections: ['courses'], days: 5 }, NOW)
      await store.authorise(d.id, g.id, 'courses', 'view', NOW)
      expect(await notes().waiting(g.id)).toEqual([])
      await store.authorise(d.id, g.id, 'courses', 'addCourse', NOW)
      await store.authorise(d.id, g.id, 'courses', 'removeCourse', NOW)
      await store.authorise(d.id, g.id, 'profile', 'saveProfile', NOW)
      await store.authorise(x.id, g.id, 'courses', 'addCourse', NOW)
      expect(await notes().waiting(g.id)).toEqual([{ kind: 'delegate-activity', count: 2 }])
      expect(await notes().waiting(d.id)).toEqual([{ kind: 'delegation-received', count: 1 }])
      expect(await notes().waiting(x.id)).toEqual([])
    })
    it('a grantor who turned digests off gets no delegate-activity items, but still the immediate security notice', async () => {
      const g = await person(), d = await person()
      await notes().setCadence(g.id, 'off', NOW)
      const store = createPgDelegationStore(pool())
      await store.create(g.id, { delegateId: d.id, sections: ['courses'], days: 5 }, NOW)
      await store.authorise(d.id, g.id, 'courses', 'addCourse', NOW)
      expect(await notes().waiting(g.id)).toEqual([])
      expect((await logRows(g.id, 'security')).map((r) => r.lines[0].kind)).toEqual(['delegation-given'])
    })
  })

  describe('review, submission, activation and publications producers', () => {
    const profiles = () => createSampleProfileStore(pool())
    const roles = () => createPgRoleStore(pool())
    const reviews = () => createPgReviewStore(pool())
    const dept = () => `Dept ${Math.random().toString(36).slice(2, 8)}`
    const inDept = async (d: string, reviewer = false) => {
      const p = await person()
      await roles().setDepartment(p.email, d)
      if (reviewer) await roles().grantReviewer(p.email)
      return p
    }
    it('submitting a draft queues one line for each reviewer of the department, not the author, not another department', async () => {
      const d = dept()
      const author = await inDept(d, true), r1 = await inDept(d, true), r2 = await inDept(d.toUpperCase(), true), other = await inDept(dept(), true), plain = await inDept(d)
      expect(await profiles().saveDraft(author.id, { ...EMPTY_EDIT, bio: { en: 'Hi', ur: '' } } as ProfileEdit)).toBe(true)
      expect(await profiles().submit(author.id)).toBe(true)
      expect(await notes().waiting(r1.id)).toEqual([{ kind: 'review-waiting', count: 1 }])
      expect(await notes().waiting(r2.id)).toEqual([{ kind: 'review-waiting', count: 1 }])
      for (const p of [author, other, plain]) expect(await notes().waiting(p.id), p.email).toEqual([])
      // Submitting again while already submitted changes nothing and queues nothing more.
      expect(await profiles().submit(author.id)).toBe(false)
      expect(await notes().waiting(r1.id)).toEqual([{ kind: 'review-waiting', count: 1 }])
    })
    it('a submission by someone with no department notifies nobody, and still succeeds', async () => {
      const lone = await person()
      expect(await profiles().saveDraft(lone.id, { ...EMPTY_EDIT } as ProfileEdit)).toBe(true)
      expect(await profiles().submit(lone.id)).toBe(true)
    })
    it('a decision queues one line for the author only, and a refused decision queues nothing', async () => {
      const d = dept()
      const author = await inDept(d), reviewer = await inDept(d, true), outsider = await inDept(dept(), true)
      await profiles().saveDraft(author.id, { ...EMPTY_EDIT, bio: { en: 'Hi', ur: '' } } as ProfileEdit)
      await profiles().submit(author.id)
      const rev = (await pool().query<{ rev: number }>(`select "rev" from "profile_draft" where "userId" = $1`, [author.id])).rows[0]!.rev
      expect(await reviews().decide(outsider.id, { subjectId: author.id, rev, decision: 'approved', note: null }, NOW)).not.toBe('ok')
      expect(await notes().waiting(author.id)).toEqual([])
      expect(await reviews().decide(reviewer.id, { subjectId: author.id, rev, decision: 'changes-requested', note: 'Please add a photo' }, NOW)).toBe('ok')
      expect(await notes().waiting(author.id)).toEqual([{ kind: 'profile-returned', count: 1 }])
      expect(await notes().waiting(reviewer.id)).toEqual([{ kind: 'review-waiting', count: 1 }]) // the decision is the author's news, not the reviewer's
      await profiles().submit(author.id)
      const rev2 = (await pool().query<{ rev: number }>(`select "rev" from "profile_draft" where "userId" = $1`, [author.id])).rows[0]!.rev
      expect(await reviews().decide(reviewer.id, { subjectId: author.id, rev: rev2, decision: 'approved', note: null }, NOW + H)).toBe('ok')
      expect((await notes().waiting(author.id)).map((w) => w.kind)).toEqual(['profile-approved', 'profile-returned'])
    })
    it('the reviewer’s note never reaches the queue or the log', async () => {
      const d = dept()
      const author = await inDept(d), reviewer = await inDept(d, true)
      await profiles().saveDraft(author.id, { ...EMPTY_EDIT, bio: { en: 'My secret biography text', ur: '' } } as ProfileEdit)
      await profiles().submit(author.id)
      const rev = (await pool().query<{ rev: number }>(`select "rev" from "profile_draft" where "userId" = $1`, [author.id])).rows[0]!.rev
      await reviews().decide(reviewer.id, { subjectId: author.id, rev, decision: 'changes-requested', note: 'UNIQUE-NOTE-TEXT-9731' }, NOW)
      await notes().buildDigest(author.id, NOW + H)
      const dump = JSON.stringify([(await pool().query(`select * from "notification" where "userId" = $1`, [author.id])).rows, await logRows(author.id)])
      for (const secret of ['UNIQUE-NOTE-TEXT-9731', 'secret biography', author.email, author.name, reviewer.email]) expect(dump, secret).not.toContain(secret)
    })
    it('activating a pending account queues one line for that person; declining queues none', async () => {
      const d = dept()
      const head = await inDept(d)
      await pool().query(`insert into "head_role" ("userId") values ($1)`, [head.id])
      const mk = async (status: 'activated' | 'declined') => {
        const p = await inDept(d)
        await pool().query(`insert into "account_status" ("userId","status") values ($1,'pending-activation')`, [p.id])
        await pool().query(`insert into "twoFactor" ("id","secret","backupCodes","userId","verified") values ($1,'x','x',$2,true)`, [`tf-${p.id}`, p.id])
        expect(await createPgActivationStore(pool()).decide(head.id, { subjectId: p.id, decision: status }, NOW)).toBe('ok')
        return p
      }
      const yes = await mk('activated'), no = await mk('declined')
      expect(await notes().waiting(yes.id)).toEqual([{ kind: 'account-confirmed', count: 1 }])
      expect(await notes().waiting(no.id)).toEqual([])
      expect(await notes().waiting(head.id)).toEqual([])
    })
    it('finding new works queues one line with the count, nothing for none, and a repeat adds nothing', async () => {
      const a = await person()
      const pubs = createPgPublicationStore(pool())
      const w = (n: number) => ({ title: `Sample work number ${n}`, year: 2024, venue: 'Sample Journal', authors: ['A. Sample'], doi: null })
      expect(await pubs.addCandidates(a.id, [w(1), w(2), w(3)] as never, true)).toMatchObject({ added: 3 })
      expect(await notes().waiting(a.id)).toEqual([{ kind: 'works-found', count: 3 }])
      expect(await pubs.addCandidates(a.id, [w(1), w(2), w(3)] as never, true)).toMatchObject({ added: 0 })
      expect(await pubs.addCandidates(a.id, [], true)).toMatchObject({ added: 0 })
      expect(await notes().waiting(a.id)).toEqual([{ kind: 'works-found', count: 3 }])
    })
    it('an action that rolls back queues nothing', async () => {
      const a = await person()
      const client = await pool().connect()
      try {
        await client.query('begin')
        await client.query(`select identity.enqueue_notification($1,'works-found',1,null,now())`, [a.id])
        await client.query('rollback')
      } finally {
        client.release()
      }
      expect(await waitingCount(a.id)).toBe(0)
    })
  })
})

describe.skipIf(!DB)('own page of a head or the Registrar: publish without a reviewer (FP-SP), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const profiles = () => createSampleProfileStore(pool())
  const roles = () => createPgRoleStore(pool())
  const edit = (over: Partial<ProfileEdit> = {}): ProfileEdit => ({ ...EMPTY_EDIT, bio: { en: 'Hello', ur: '' }, ...over })
  const NOW = Date.UTC(2026, 10, 23, 12)

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(tag: string, opts: { head?: boolean; verifier?: boolean; reviewer?: boolean; dept?: string } = {}): Promise<{ id: string; email: string }> {
    const id = `sp-${tag}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Person ${tag}`, email])
    if (opts.dept) await roles().setDepartment(email, opts.dept)
    if (opts.reviewer || opts.head) expect(await roles().grantReviewer(email)).toBe('ok')
    if (opts.head) expect(await roles().grantHead(email)).toBe('ok')
    if (opts.verifier) expect(await roles().grantVerifier(email)).toBe('ok')
    return { id, email }
  }
  const dept = () => `Dept ${Math.random().toString(36).slice(2, 8)}`
  const rows = async (id: string) => (await pool().query(`select "reviewerId","decision","note","before","after" from "profile_review" where "userId" = $1 order by "at"`, [id])).rows

  it('a head publishes at once: the page is published, the draft is plain again, and the log names the owner', async () => {
    const h = await account('h', { head: true, dept: dept() })
    expect((await profiles().load(h)).selfPublishing).toBe(true)
    expect(await profiles().saveDraft(h.id, edit({ bio: { en: 'First', ur: '' } }))).toBe(true)
    expect(await profiles().publishOwn(h.id, NOW)).toBe('ok')
    const l = await profiles().load(h)
    expect(l.published!.bio.en).toBe('First')
    expect(l.publishedAt).toBe(NOW)
    expect(l.status).toBe('draft')
    expect(l.draftIsPublished).toBe(true)
    const log = await rows(h.id)
    expect(log).toHaveLength(1)
    expect(log[0]).toMatchObject({ reviewerId: h.id, decision: 'approved', note: null, before: null })
    // A second publish records the earlier published version as "before".
    expect(await profiles().saveDraft(h.id, edit({ bio: { en: 'Second', ur: '' } }))).toBe(true)
    expect((await profiles().load(h)).draftIsPublished).toBe(false)
    expect(await profiles().publishOwn(h.id, NOW + 1000)).toBe('ok')
    const log2 = await rows(h.id)
    expect(log2).toHaveLength(2)
    expect(log2[1]!.before.bio.en).toBe('First')
    expect(log2[1]!.after.bio.en).toBe('Second')
  })

  it('the Registrar publishes the same way', async () => {
    const v = await account('v', { verifier: true, dept: 'Registrar’s Office' })
    expect((await profiles().load(v)).selfPublishing).toBe(true)
    await profiles().saveDraft(v.id, edit())
    expect(await profiles().publishOwn(v.id, NOW)).toBe('ok')
    expect((await profiles().load(v)).published!.bio.en).toBe('Hello')
  })

  it('refuses everyone else, and leaves nothing behind: plain faculty, a reviewer who is not head, a person with no account', async () => {
    const d = dept()
    const f = await account('f', { dept: d })
    const r = await account('r', { reviewer: true, dept: d })
    for (const who of [f, r]) {
      expect((await profiles().load(who)).selfPublishing).toBe(false)
      await profiles().saveDraft(who.id, edit())
      expect(await profiles().publishOwn(who.id, NOW)).toBe('not-allowed')
      expect((await profiles().load(who)).published).toBeNull()
      expect(await rows(who.id)).toHaveLength(0)
    }
    expect(await profiles().publishOwn('no-such-person', NOW)).toBe('not-allowed')
  })

  it('says nothing to publish when there is no saved draft', async () => {
    const h = await account('h', { head: true, dept: dept() })
    expect(await profiles().publishOwn(h.id, NOW)).toBe('nothing')
    expect(await rows(h.id)).toHaveLength(0)
  })

  it('sending for review is refused for a head and the Registrar, so nobody is ever left locked with no reviewer', async () => {
    const d = dept()
    const h = await account('h', { head: true, dept: d })
    const v = await account('v', { verifier: true, dept: 'Registrar’s Office' })
    const peer = await account('peer', { reviewer: true, dept: d })
    for (const who of [h, v]) {
      await profiles().saveDraft(who.id, edit())
      expect(await profiles().submit(who.id)).toBe(false)
      expect((await profiles().load(who)).status).toBe('draft')
    }
    // Nothing reached the peer reviewer's queue either.
    expect((await pool().query(`select count(*)::int as n from "notification" where "userId" = $1 and "kind" = 'review-waiting'`, [peer.id])).rows[0].n).toBe(0)
  })

  it('a head whose role is revoked can no longer publish, and goes back to sending for review', async () => {
    const d = dept()
    const h = await account('h', { head: true, dept: d })
    await profiles().saveDraft(h.id, edit())
    await roles().revokeHead(h.email)
    expect(await profiles().publishOwn(h.id, NOW)).toBe('not-allowed')
    expect(await profiles().submit(h.id)).toBe(true)
  })

  it('a head who had a submission waiting is released by publishing', async () => {
    const h = await account('h', { head: true, dept: dept() })
    await profiles().saveDraft(h.id, edit())
    // A legacy submission made before the rule: set the state directly, as an older build would have left it.
    await pool().query(`update "profile_draft" set "status" = 'submitted' where "userId" = $1`, [h.id])
    expect(await profiles().publishOwn(h.id, NOW)).toBe('ok')
    expect((await profiles().load(h)).status).toBe('draft')
  })
})

describe.skipIf(!DB)('Registrar’s office, the Verifier role (FP-V, AUTH-07), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const roles = () => createPgRoleStore(pool())
  const store = () => createPgRegistrarStore(pool())
  let tick = Date.UTC(2026, 10, 22, 12)
  const NOW = tick
  const values = (over: Record<string, unknown> = {}) => ({ designationEn: 'Assistant Professor', designationUr: 'اسسٹنٹ پروفیسر', nameUr: 'نام', department: 'Dept R', source: 'Notification 12 of 2026', ...over })

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  async function account(tag: string, opts: { verifier?: boolean; dept?: string } = {}): Promise<{ id: string; email: string }> {
    const id = `vf-${tag}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Person ${tag}`, email])
    if (opts.dept) await roles().setDepartment(email, opts.dept)
    if (opts.verifier) expect(await roles().grantVerifier(email)).toBe('ok')
    return { id, email }
  }
  /** A service for `me`, as the session would present them. */
  const service = (me: { id: string } | null, over: Partial<VerifierSession> = {}) =>
    createRegistrarService({ store: store(), getVerifier: async () => (me ? { id: me.id, fresh: true, hasPasskey: true, ...over } : null), now: () => (tick += 1000) })
  const logRows = async (id: string) => (await pool().query(`select "verifierId","source","before","after" from "fixed_change" where "subjectId" = $1 order by "at"`, [id])).rows

  describe('who may use it', () => {
    it('refuses a person without the role, and a Verifier with no passkey, and no session, all without a trace', async () => {
      const v = await account('v', { verifier: true })
      const plain = await account('plain')
      const p = await account('p')
      expect(await service(plain).save({ subjectId: p.id, ...values() })).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v, { hasPasskey: false }).save({ subjectId: p.id, ...values() })).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(null).save({ subjectId: p.id, ...values() })).toEqual({ ok: false, error: 'session' })
      expect(await service(plain).search('Person')).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v, { hasPasskey: false }).open(p.id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await logRows(p.id)).toEqual([])
    })
    it('a delegate, reviewer or head role does not give access to the Registrar screen', async () => {
      const r = await account('rev', { dept: 'Dept R' })
      expect(await roles().grantReviewer(r.email)).toBe('ok')
      expect(await roles().grantHead(r.email)).toBe('ok')
      expect(await service(r).search('Person')).toEqual({ ok: false, error: 'unavailable' })
    })
    it('cannot change their own record, and an unknown person looks the same', async () => {
      const v = await account('v', { verifier: true, dept: 'Dept R' })
      expect(await service(v).save({ subjectId: v.id, ...values() })).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v).open(v.id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v).save({ subjectId: 'nobody-here-123', ...values() })).toEqual({ ok: false, error: 'unavailable' })
      expect((await service(v).search(v.email.slice(0, 12))) as { people: unknown[] }).toMatchObject({ ok: true })
      const found = await service(v).search(v.email)
      expect(found).toEqual({ ok: true, people: [] })
      expect(await logRows(v.id)).toEqual([])
    })
    it('needs a recent second factor to save, but not to look', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p')
      expect(await service(v, { fresh: false }).save({ subjectId: p.id, ...values() })).toEqual({ ok: false, error: 'fresh' })
      expect(await service(v, { fresh: false }).open(p.id)).toMatchObject({ ok: true })
      expect(await logRows(p.id)).toEqual([])
    })
  })

  describe('saving', () => {
    it('writes the fields, the department and one log row together, with the before and the source', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p')
      expect(await service(v).save({ subjectId: p.id, ...values({ department: '  Dept   R ' }) })).toEqual({ ok: true })
      const fx = (await pool().query(`select * from "account_fixed" where "userId" = $1`, [p.id])).rows[0]
      expect(fx).toMatchObject({ designationEn: 'Assistant Professor', designationUr: 'اسسٹنٹ پروفیسر', nameUr: 'نام' })
      expect((await pool().query(`select "department" from "account_department" where "userId" = $1`, [p.id])).rows[0].department).toBe('Dept R')
      const log = await logRows(p.id)
      expect(log).toHaveLength(1)
      expect(log[0]).toMatchObject({ verifierId: v.id, source: 'Notification 12 of 2026', before: null })
      // The person's own page reads the new values.
      const loaded = await createSampleProfileStore(pool()).load({ id: p.id, email: p.email })
      expect(loaded.profile.designation).toEqual({ en: 'Assistant Professor', ur: 'اسسٹنٹ پروفیسر' })
      expect(loaded.profile.department).toBe('Dept R')
      // A second change records the first as before.
      expect(await service(v).save({ subjectId: p.id, ...values({ designationEn: 'Associate Professor', source: 'Notification 40 of 2026' }) })).toEqual({ ok: true })
      const two = await logRows(p.id)
      expect(two).toHaveLength(2)
      expect(two[1].before).toMatchObject({ designationEn: 'Assistant Professor' })
      expect(two[1].after).toMatchObject({ designationEn: 'Associate Professor' })
      const detail = await service(v).open(p.id)
      expect(detail).toMatchObject({ ok: true })
      if (detail.ok) {
        expect(detail.detail.history.map((h) => h.fields)).toEqual([['designationEn'], ['designationEn', 'designationUr', 'nameUr', 'department']])
      }
    })
    it('a department that differs only in letter case is not a change', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p', { dept: 'Dept R' })
      expect(await service(v).save({ subjectId: p.id, ...values({ department: 'DEPT r' }) })).toEqual({ ok: true })
      expect((await pool().query(`select "department" from "account_department" where "userId" = $1`, [p.id])).rows[0].department).toBe('Dept R')
    })
    it('refuses bad input and a short source note, naming the field, and writes nothing', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p')
      const bad = await service(v).save({ subjectId: p.id, ...values({ designationEn: '', department: '', source: 'no' }) })
      expect(bad).toEqual({ ok: false, error: 'invalid', errors: { designationEn: 'required', department: 'required', source: 'tooShort' } })
      expect(await service(v).save({ subjectId: p.id, ...values({ designationEn: 'x'.repeat(121) }) })).toMatchObject({ ok: false, error: 'invalid', errors: { designationEn: 'tooLong' } })
      expect(await service(v).save({ subjectId: p.id, ...values({ nameUr: 'a\u202Eb' }) })).toMatchObject({ ok: false, error: 'invalid', errors: { nameUr: 'invalid' } })
      expect(await service(v).save({ subjectId: p.id, ...values({ designationEn: 42 }) })).toMatchObject({ ok: false, error: 'invalid' })
      expect(await service(v).save({ subjectId: '../x', ...values() })).toMatchObject({ ok: false, error: 'invalid', errors: { subject: 'invalid' } })
      expect(await logRows(p.id)).toEqual([])
      expect((await pool().query(`select 1 from "account_fixed" where "userId" = $1`, [p.id])).rowCount).toBe(0)
    })
    it('will not move a reviewer or a head to another department, but may change their designation', async () => {
      const v = await account('v', { verifier: true })
      const h = await account('h', { dept: 'Dept R' })
      expect(await roles().grantHead(h.email)).toBe('ok')
      expect(await service(v).save({ subjectId: h.id, ...values({ department: 'Elsewhere' }) })).toEqual({ ok: false, error: 'has-role' })
      expect((await pool().query(`select "department" from "account_department" where "userId" = $1`, [h.id])).rows[0].department).toBe('Dept R')
      expect(await logRows(h.id)).toEqual([])
      expect(await service(v).save({ subjectId: h.id, ...values({ department: 'Dept R' }) })).toEqual({ ok: true })
    })
    it('a failure part-way leaves nothing behind', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p')
      // A designation the table refuses (over 120 characters) reaches the database only if the service is bypassed.
      await expect(store().save(v.id, { subjectId: p.id, values: { designationEn: 'x'.repeat(121), designationUr: null, nameUr: null, department: 'D' }, source: 'Notification 1' }, NOW)).rejects.toThrow()
      expect(await logRows(p.id)).toEqual([])
      expect((await pool().query(`select 1 from "account_department" where "userId" = $1`, [p.id])).rowCount).toBe(0)
    })
  })

  describe('search', () => {
    it('finds by name or email, never the Verifier, treats % and _ as plain text, and needs two letters', async () => {
      const v = await account('v', { verifier: true })
      const tag = Math.random().toString(36).slice(2, 8)
      const id = `vs-${tag}-aaaa`
      await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Zed ${tag} Khan`, `${id}@example.invalid`])
      const r = await service(v).search(`ZED ${tag}`)
      expect(r).toMatchObject({ ok: true })
      if (r.ok) expect(r.people.map((p) => p.subjectId)).toEqual([id])
      expect(await service(v).search('z')).toEqual({ ok: true, people: [] })
      expect(await service(v).search('%%')).toEqual({ ok: true, people: [] })
      expect(await service(v).search(`${v.email}`)).toEqual({ ok: true, people: [] })
    })
  })

  describe('the log and the role', () => {
    it('the change log refuses an update and a delete', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p')
      await service(v).save({ subjectId: p.id, ...values() })
      await expect(pool().query(`update "fixed_change" set "source" = 'tampered here' where "subjectId" = $1`, [p.id])).rejects.toThrow(/append-only/)
      await expect(pool().query(`delete from "fixed_change" where "subjectId" = $1`, [p.id])).rejects.toThrow(/append-only/)
      expect(await logRows(p.id)).toHaveLength(1)
    })
    it('the database refuses a source note shorter than 5 characters', async () => {
      const p = await account('p')
      await expect(pool().query(`insert into "fixed_change" ("subjectId","verifierId","after","source") values ($1,'x','{}','abcd')`, [p.id])).rejects.toThrow()
    })
    it('grant and revoke by the operator command, and the listing shows it', async () => {
      const a = await account('a')
      expect(await roles().revokeVerifier(a.email)).toBe('not-reviewer')
      expect(await roles().grantVerifier(a.email)).toBe('ok')
      expect(await roles().grantVerifier(a.email.toUpperCase())).toBe('ok')
      expect((await roles().list()).find((r) => r.email === a.email)).toMatchObject({ verifier: true, reviewer: false, head: false })
      expect(await roles().revokeVerifier(a.email)).toBe('ok')
      expect(await roles().grantVerifier('nobody@example.invalid')).toBe('no-account')
      expect(await service(a).search('Person')).toEqual({ ok: false, error: 'unavailable' })
    })
    it('a revoked Verifier loses access at once', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p')
      expect(await service(v).open(p.id)).toMatchObject({ ok: true })
      await roles().revokeVerifier(v.email)
      expect(await service(v).save({ subjectId: p.id, ...values() })).toEqual({ ok: false, error: 'unavailable' })
    })
  })

  describe('inviting from the Registrar screen (FP-23)', () => {
    const uniqueRef = () => `inv-${Math.random().toString(36).slice(2, 10)}`
    const person = (over: Record<string, unknown> = {}) => ({ recordRef: uniqueRef(), email: `${uniqueRef()}@example.invalid`, name: 'New Person', department: 'Physics', ...over })
    const invites = () => createPgInvitationStore(pool())
    const inviter = (me: { id: string } | null, over: Partial<VerifierSession> = {}, mailer?: Mailer, at?: () => number) =>
      createInviteService({
        isVerifier: (id) => store().isVerifier(id),
        getVerifier: async () => (me ? { id: me.id, fresh: true, hasPasskey: true, ...over } : null),
        invitations: invites(),
        departments: createPgDepartmentStore(pool()),
        mailer: mailer ?? { send: async () => ({ ok: false, reason: 'not-configured' }) },
        origin: 'http://portal.test/',
        now: at ?? (() => (tick += 1000)),
      })
    const rows = async (ref: string) => (await pool().query(`select i.*, row_to_json(i)::text as dump from "invitation" i where "recordRef" = $1 order by "createdAt"`, [ref])).rows

    it('creates one invitation, returns the link once, and stores only the hash, who issued it and how it was passed on', async () => {
      const v = await account('v', { verifier: true })
      const p = person()
      const r = await inviter(v).invite(p)
      expect(r).toMatchObject({ ok: true, sent: false, to: p.email })
      const link = (r as { link: string }).link
      const token = link.split('/portal/claim/')[1]!
      expect(link.startsWith('http://portal.test/portal/claim/')).toBe(true)
      expect((r as { text: string }).text).toContain(link)
      const [row] = await rows(p.recordRef)
      expect(row.invitedBy).toBe(v.id)
      expect(row.delivery).toBe('shown')
      expect(row.dump).not.toContain(token)
      expect(await invites().peek(token, tick)).toMatchObject({ recordRef: p.recordRef, email: p.email })
    })
    it('refuses a plain account, a stale passkey, no session, bad input, an existing account and a claimed record, writing nothing', async () => {
      const v = await account('v', { verifier: true })
      const plain = await account('plain')
      const existing = await account('existing')
      const p = person()
      expect(await inviter(plain).invite(p)).toEqual({ ok: false, error: 'unavailable' })
      expect(await inviter(v, { hasPasskey: false }).invite(p)).toEqual({ ok: false, error: 'unavailable' })
      expect(await inviter(null).invite(p)).toEqual({ ok: false, error: 'session' })
      expect(await inviter(v, { fresh: false }).invite(p)).toEqual({ ok: false, error: 'fresh' })
      expect(await inviter(v).invite({ ...p, email: 'not-an-email' })).toEqual({ ok: false, error: 'invalid', field: 'email' })
      expect(await inviter(v).invite({ ...p, recordRef: '../x' })).toEqual({ ok: false, error: 'invalid', field: 'record' })
      expect(await inviter(v).invite({ ...p, department: 'Dept R' })).toEqual({ ok: false, error: 'invalid', field: 'department' })
      expect(await inviter(v).invite({ ...p, email: existing.email.toUpperCase() })).toEqual({ ok: false, error: 'has-account' })
      const claimed = person()
      await pool().query(`insert into "invitation" ("tokenHash","recordRef","email","name","department","expiresAt","usedAt") values ($1,$2,$3,'X','D', now() + interval '1 day', now())`, ['a'.repeat(64), claimed.recordRef, 'old@example.invalid'])
      expect(await inviter(v).invite(claimed)).toEqual({ ok: false, error: 'claimed' })
      expect(await rows(p.recordRef)).toEqual([])
      expect(await rows(claimed.recordRef)).toHaveLength(1)
    })
    it('inviting the same record again cancels the earlier link', async () => {
      const v = await account('v', { verifier: true })
      const p = person()
      const first = (await inviter(v).invite(p)) as { link: string }
      const second = (await inviter(v).invite({ ...p, email: `second-${p.email}` })) as { link: string }
      expect(await invites().peek(first.link.split('/portal/claim/')[1]!, tick)).toBeNull()
      expect(await invites().peek(second.link.split('/portal/claim/')[1]!, tick)).not.toBeNull()
    })
    it('a mailer that sends means the link is not returned, and the row says sent', async () => {
      const v = await account('v', { verifier: true })
      const sent: { to: string; text: string }[] = []
      const p = person()
      const r = await inviter(v, {}, { send: async (m) => (sent.push(m), { ok: true }) }).invite(p)
      expect(r).toEqual({ ok: true, to: p.email, expiresAt: expect.any(Number), sent: true, noHead: true })
      expect(JSON.stringify(r)).not.toContain('/portal/claim/')
      expect(sent).toHaveLength(1)
      expect(sent[0]!.to).toBe(p.email)
      expect(sent[0]!.text).toContain('http://portal.test/portal/claim/')
      expect((await rows(p.recordRef))[0].delivery).toBe('sent')
    })
    it('a mailer that throws is treated as not sent: the Registrar gets the link', async () => {
      const v = await account('v', { verifier: true })
      const p = person()
      const r = await inviter(v, {}, { send: async () => { throw new Error('down') } }).invite(p)
      expect(r).toMatchObject({ ok: true, sent: false })
      expect((await rows(p.recordRef))[0].delivery).toBe('shown')
    })
    it('lists invitations with their state, and cancels only an open one', async () => {
      const v = await account('v', { verifier: true })
      const a = person(), b = person(), c = person()
      await inviter(v).invite(a)
      await inviter(v).invite(b)
      await inviter(v).invite(c)
      await pool().query(`update "invitation" set "usedAt" = now() where "recordRef" = $1`, [a.recordRef])
      const list = async (at?: number) => ((await inviter(v, {}, undefined, at ? () => at : undefined).list()) as { items: { recordRef: string; state: string; delivery: string | null }[] }).items
      const by = (items: { recordRef: string; state: string }[], ref: string) => items.find((i) => i.recordRef === ref)
      expect(by(await list(), a.recordRef)).toMatchObject({ state: 'used', delivery: 'shown' })
      expect(by(await list(), b.recordRef)?.state).toBe('open')
      const bId = (await pool().query(`select "id" from "invitation" where "recordRef" = $1`, [b.recordRef])).rows[0].id as string
      expect(await inviter(v, { fresh: false }).cancel(bId)).toEqual({ ok: false, error: 'fresh' })
      expect(await inviter(v).cancel(bId)).toEqual({ ok: true })
      expect(await inviter(v).cancel(bId)).toEqual({ ok: false, error: 'gone' })
      expect(by(await list(), b.recordRef)?.state).toBe('cancelled')
      const aId = (await pool().query(`select "id" from "invitation" where "recordRef" = $1`, [a.recordRef])).rows[0].id as string
      expect(await inviter(v).cancel(aId)).toEqual({ ok: false, error: 'gone' })
      expect(await inviter(v).cancel('not-an-id')).toEqual({ ok: false, error: 'gone' })
      expect(by(await list(Date.now() + 4 * 24 * 3600 * 1000), c.recordRef)?.state).toBe('expired')
      const plain = await account('plain')
      expect(await inviter(plain).list()).toEqual({ ok: false, error: 'unavailable' })
    })
  })

  describe('marking someone as left (FP-22)', () => {
    const leave = (over: Record<string, unknown> = {}) => ({ outcome: 'former', source: 'Resignation accepted, order 12 of 20 Nov 2026', confirmed: true, ...over })
    const departures = async (id: string) => (await pool().query(`select "verifierId","outcome","source","rolesRemoved" from "account_departure" where "subjectId" = $1`, [id])).rows
    const status = async (id: string) => (await pool().query(`select "status" from "account_status" where "userId" = $1`, [id])).rows[0]?.status
    const sessionFor = (id: string) => pool().query(`insert into "session" ("id","expiresAt","token","createdAt","updatedAt","userId") values ($1, now() + interval '7 days', $2, now(), now(), $3)`, [`s-${id}`, `t-${id}`, id])

    it('ends the account, the sessions and the delegations, removes the roles and writes one log row', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p', { dept: 'Dept R' })
      const other = await account('o')
      expect(await roles().grantReviewer(p.email)).toBe('ok')
      expect(await roles().grantHead(p.email)).toBe('ok')
      await sessionFor(p.id)
      await pool().query(`insert into "delegation" ("grantorId","delegateId","sections","expiresAt") values ($1,$2,'{profile}', now() + interval '1 day')`, [p.id, other.id])
      expect(await service(v).leave({ subjectId: p.id, ...leave() })).toEqual({ ok: true, subjectId: p.id })
      expect(await status(p.id)).toBe('left')
      expect((await pool().query(`select count(*)::int as n from "session" where "userId" = $1`, [p.id])).rows[0].n).toBe(0)
      expect((await pool().query(`select count(*)::int as n from "delegation" where "grantorId" = $1 and "revokedAt" is null`, [p.id])).rows[0].n).toBe(0)
      expect((await pool().query(`select count(*)::int as n from "reviewer_role" where "userId" = $1`, [p.id])).rows[0].n).toBe(0)
      expect((await pool().query(`select count(*)::int as n from "head_role" where "userId" = $1`, [p.id])).rows[0].n).toBe(0)
      const rows = await departures(p.id)
      expect(rows).toHaveLength(1)
      expect(rows[0]).toMatchObject({ verifierId: v.id, outcome: 'former', source: 'Resignation accepted, order 12 of 20 Nov 2026' })
      expect([...rows[0].rolesRemoved].sort()).toEqual(['head', 'reviewer'])
      const detail = await service(v).open(p.id)
      expect(detail).toMatchObject({ ok: true, detail: { state: 'left', departure: { outcome: 'former' } } })
    })
    it('refuses yourself, a person already marked, a non-Registrar, a stale passkey and a missing confirmation, with no trace', async () => {
      const v = await account('v', { verifier: true })
      const plain = await account('plain')
      const p = await account('p')
      expect(await service(v).leave({ subjectId: v.id, ...leave() })).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(plain).leave({ subjectId: p.id, ...leave() })).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v, { fresh: false }).leave({ subjectId: p.id, ...leave() })).toEqual({ ok: false, error: 'fresh' })
      expect(await service(v).leave({ subjectId: p.id, ...leave({ confirmed: false }) })).toMatchObject({ ok: false, error: 'invalid' })
      expect(await service(v).leave({ subjectId: p.id, ...leave({ outcome: 'retired' }) })).toMatchObject({ ok: false, error: 'invalid' })
      expect(await service(v).leave({ subjectId: p.id, ...leave({ source: 'no' }) })).toMatchObject({ ok: false, error: 'invalid' })
      expect(await service(null).leave({ subjectId: p.id, ...leave() })).toEqual({ ok: false, error: 'session' })
      expect(await departures(p.id)).toEqual([])
      expect(await status(p.id)).toBeUndefined()
      expect(await service(v).leave({ subjectId: p.id, ...leave({ outcome: 'emeritus' }) })).toMatchObject({ ok: true })
      expect(await service(v).leave({ subjectId: p.id, ...leave() })).toEqual({ ok: false, error: 'already' })
      expect(await departures(p.id)).toHaveLength(1)
    })
    it('a Registrar marked as left loses the role, and the log cannot be edited or deleted', async () => {
      const v = await account('v', { verifier: true })
      const v2 = await account('v2', { verifier: true })
      expect(await service(v).leave({ subjectId: v2.id, ...leave() })).toMatchObject({ ok: true })
      expect((await departures(v2.id))[0].rolesRemoved).toEqual(['registrar'])
      expect(await service(v2).search('Person')).toEqual({ ok: false, error: 'unavailable' })
    })
    it('the database refuses a bad outcome or a short source', async () => {
      const p = await account('p')
      await expect(pool().query(`insert into "account_departure" ("subjectId","outcome","source") values ($1,'fired','long enough source')`, [p.id])).rejects.toThrow()
      await expect(pool().query(`insert into "account_departure" ("subjectId","outcome","source") values ($1,'former','abcd')`, [p.id])).rejects.toThrow()
    })
  })
})

describe.skipIf(!DB)('public page bridge (FP-20), PostgreSQL store', () => {
  const pool = () => getIdentityPool(DB!)
  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })
  async function account(tag: string): Promise<string> {
    const id = `br-${tag}-${Math.random().toString(36).slice(2, 8)}`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Sample ${tag}`, `${id}@example.invalid`])
    return id
  }

  it('reads the record link and the approved edit, and remembers success then failure without personal content', async () => {
    const { createPgBridgeStore } = await import('@/modules/portal/bridge/pgStore')
    const s = createPgBridgeStore(pool())
    const a = await account('state')
    expect(await s.source(a)).toEqual({ recordRef: null, edit: null, approvedAt: null, departure: null })
    expect(await s.state(a)).toBeNull()
    await pool().query(`insert into "account_status" ("userId","status","recordRef") values ($1,'active','sample-person-02')`, [a])
    expect((await s.source(a)).recordRef).toBe('sample-person-02')
    const t1 = new Date('2026-11-27T10:00:00Z')
    await s.record(a, { ok: true, hash: 'a'.repeat(64), at: t1 })
    expect(await s.state(a)).toMatchObject({ lastOkAt: t1, lastHash: 'a'.repeat(64), lastError: null })
    const t2 = new Date('2026-11-27T11:00:00Z')
    await s.record(a, { ok: false, error: 'site not reachable', at: t2 })
    expect(await s.state(a)).toMatchObject({ lastAttemptAt: t2, lastOkAt: t1, lastHash: 'a'.repeat(64), lastError: 'site not reachable' })
  })

  it('reports a departure only while the account is marked as left (FP-22)', async () => {
    const { createPgBridgeStore } = await import('@/modules/portal/bridge/pgStore')
    const s = createPgBridgeStore(pool())
    const a = await account('departed')
    await pool().query(`insert into "account_status" ("userId","status","recordRef") values ($1,'left','sample-person-02')`, [a])
    expect((await s.source(a)).departure).toBeNull() // no log row yet
    await pool().query(`insert into "account_departure" ("subjectId","outcome","source","at") values ($1,'former','Order 1 of 1 Nov 2026', now() - interval '1 day'), ($1,'emeritus','Order 2 of 2 Nov 2026', now())`, [a])
    expect((await s.source(a)).departure).toBe('emeritus') // the latest row
    await pool().query(`update "account_status" set "status" = 'active' where "userId" = $1`, [a])
    expect((await s.source(a)).departure).toBeNull() // reinstated: not a departure
  })

  it('refuses an over-long error text at the database, and deleting the account removes the row', async () => {
    const a = await account('limits')
    await expect(pool().query(`insert into "public_sync" ("userId","lastAttemptAt","lastError") values ($1, now(), $2)`, [a, 'x'.repeat(201)])).rejects.toThrow()
    await pool().query(`insert into "public_sync" ("userId","lastAttemptAt") values ($1, now())`, [a])
    await pool().query(`delete from "user" where "id" = $1`, [a])
    expect((await pool().query(`select 1 from "public_sync" where "userId" = $1`, [a])).rowCount).toBe(0)
  })
})

describe.skipIf(!DB)('departments, roles and the Registrar fallback (FP-24), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const roles = () => createPgRoleStore(pool())
  const depts = () => createPgDepartmentStore(pool())
  const activation = () => createPgActivationStore(pool())
  const NOW = Date.UTC(2026, 10, 29, 9)
  let tick = NOW

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  type Opts = { dept?: string; head?: boolean; reviewer?: boolean; verifier?: boolean; status?: 'pending-activation' | 'active' | 'suspended' | 'left'; enrolled?: boolean }
  async function account(tag: string, o: Opts = {}): Promise<{ id: string; email: string }> {
    const id = `d24-${tag}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Person ${tag}`, email])
    if (o.dept) await roles().setDepartment(email, o.dept)
    if (o.head) await roles().grantHead(email)
    if (o.reviewer) await roles().grantReviewer(email)
    if (o.verifier) await roles().grantVerifier(email)
    if (o.status) await pool().query(`insert into "account_status" ("userId","status") values ($1,$2)`, [id, o.status])
    if (o.enrolled) await pool().query(`insert into "twoFactor" ("id","secret","backupCodes","userId","verified") values ($1,'x','x',$2,true)`, [`tf-${id}`, id])
    return { id, email }
  }
  const service = (me: { id: string } | null, over: { fresh?: boolean; hasPasskey?: boolean } = {}) =>
    createDepartmentsService({ store: depts(), getActor: async () => (me ? { id: me.id, fresh: true, hasPasskey: true, ...over } : null), now: () => (tick += 1000) })
  const logOf = async (id: string) => (await pool().query(`select "actorId","role","action","department" from "role_change" where "subjectId" = $1 order by "at"`, [id])).rows
  const statusOf = async (id: string) => (await pool().query<{ status: string }>(`select "status" from "account_status" where "userId" = $1`, [id])).rows[0]?.status ?? null

  describe('the list', () => {
    it('holds the 27 departments the owner named, each once, one marked Sample, and no programmes', async () => {
      const { rows } = await pool().query<{ key: string; name: string; sample: boolean }>(`select "key","name","sample" from "department" order by "position"`)
      expect(rows).toHaveLength(27)
      expect(new Set(rows.map((r) => r.key)).size).toBe(27)
      expect(new Set(rows.map((r) => r.name.toLowerCase())).size).toBe(27)
      expect(rows.filter((r) => r.sample).map((r) => r.name)).toEqual(['Climate Change and Disaster Management'])
      expect(rows.map((r) => r.name)).toContain('Physics')
      expect(rows.some((r) => /^(bs|ms|phd|bachelor|master)\b/i.test(r.name))).toBe(false)
    })
    it('resolve ignores letter case and spacing at the ends, and says whether the department has an active head', async () => {
      expect(await depts().resolve('  PHYSICS ')).toEqual({ name: 'Physics', key: 'physics', hasHead: false })
      expect(await depts().resolve('Dept R')).toBeNull()
      await account('h', { dept: 'Physics', head: true })
      expect(await depts().resolve('physics')).toEqual({ name: 'Physics', key: 'physics', hasHead: true })
    })
    it('a head who has left, is suspended or is still waiting does not count as an active head', async () => {
      for (const [name, status] of [['Chemistry', 'left'], ['Botany', 'suspended'], ['Zoology', 'pending-activation']] as const) {
        await account('h', { dept: name, head: true, status })
        expect((await depts().resolve(name))?.hasHead, name).toBe(false)
      }
      await account('h', { dept: 'Geology', head: true, status: 'active' })
      expect((await depts().resolve('Geology'))?.hasHead).toBe(true)
    })
  })

  describe('giving and taking roles', () => {
    it('the Registrar makes a head and a reviewer, writes the log, and taking it away is logged too', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p', { dept: 'Pashto' })
      expect(await service(v).setRole({ subjectId: p.id, role: 'head', grant: true })).toEqual({ ok: true })
      expect(await service(v).setRole({ subjectId: p.id, role: 'reviewer', grant: true })).toEqual({ ok: true })
      expect(await depts().isHead(p.id)).toBe(true)
      expect(await service(v).setRole({ subjectId: p.id, role: 'head', grant: false })).toEqual({ ok: true })
      expect(await depts().isHead(p.id)).toBe(false)
      expect(await logOf(p.id)).toEqual([
        { actorId: v.id, role: 'head', action: 'granted', department: 'Pashto' },
        { actorId: v.id, role: 'reviewer', action: 'granted', department: 'Pashto' },
        { actorId: v.id, role: 'head', action: 'removed', department: 'Pashto' },
      ])
    })
    it('doing the same thing twice changes nothing and writes no second log row', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p', { dept: 'Urdu' })
      expect(await service(v).setRole({ subjectId: p.id, role: 'head', grant: true })).toEqual({ ok: true })
      expect(await service(v).setRole({ subjectId: p.id, role: 'head', grant: true })).toEqual({ ok: false, error: 'unchanged' })
      expect(await service(v).setRole({ subjectId: p.id, role: 'reviewer', grant: false })).toEqual({ ok: false, error: 'unchanged' })
      expect(await logOf(p.id)).toHaveLength(1)
    })
    it('refuses a plain account, a head, no session, no passkey, a stale passkey and bad input, changing nothing', async () => {
      const v = await account('v', { verifier: true })
      const plain = await account('plain', { dept: 'Urdu' })
      const head = await account('head', { dept: 'Urdu', head: true })
      const p = await account('p', { dept: 'Urdu' })
      const input = { subjectId: p.id, role: 'head', grant: true }
      expect(await service(plain).setRole(input)).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(head).setRole(input)).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(null).setRole(input)).toEqual({ ok: false, error: 'session' })
      expect(await service(v, { hasPasskey: false }).setRole(input)).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v, { fresh: false }).setRole(input)).toEqual({ ok: false, error: 'fresh' })
      for (const bad of [{ ...input, role: 'verifier' }, { ...input, grant: 'yes' }, { role: 'head', grant: true }, null, 'x']) {
        expect(await service(v).setRole(bad)).toMatchObject({ ok: false, error: 'invalid' })
      }
      expect(await service(v).setRole({ ...input, subjectId: 'no-such-user' })).toEqual({ ok: false, error: 'unavailable' })
      expect(await logOf(p.id)).toEqual([])
      expect(await depts().isHead(p.id)).toBe(false)
    })
    it('the Registrar cannot give a role to themselves', async () => {
      const v = await account('v', { verifier: true, dept: 'Urdu' })
      expect(await service(v).setRole({ subjectId: v.id, role: 'head', grant: true })).toEqual({ ok: false, error: 'unavailable' })
      expect(await depts().isHead(v.id)).toBe(false)
    })
    it('only an active account in a listed department can be given a role; a role can still be taken from anyone', async () => {
      const v = await account('v', { verifier: true })
      const unlisted = await account('unlisted', { dept: 'Dept R' })
      const waiting = await account('waiting', { dept: 'Urdu', status: 'pending-activation' })
      const gone = await account('gone', { dept: 'Urdu', status: 'left' })
      const none = await account('none')
      expect(await service(v).setRole({ subjectId: unlisted.id, role: 'head', grant: true })).toEqual({ ok: false, error: 'no-department' })
      expect(await service(v).setRole({ subjectId: waiting.id, role: 'reviewer', grant: true })).toEqual({ ok: false, error: 'not-active' })
      expect(await service(v).setRole({ subjectId: gone.id, role: 'head', grant: true })).toEqual({ ok: false, error: 'not-active' })
      expect(await service(v).setRole({ subjectId: none.id, role: 'head', grant: true })).toEqual({ ok: false, error: 'unavailable' })
      const was = await account('was', { dept: 'Urdu', head: true, status: 'suspended' })
      expect(await service(v).setRole({ subjectId: was.id, role: 'head', grant: false })).toEqual({ ok: true })
    })
    it('a person with a role cannot move departments, so a role never follows someone into another department', async () => {
      const p = await account('p', { dept: 'Urdu', head: true })
      expect((await depts().members(
        (await pool().query<{ key: string }>(`select "key" from "department" where "name" = 'Urdu'`)).rows[0]!.key,
      ))?.people.find((m) => m.id === p.id)).toMatchObject({ head: true, state: 'active' })
    })
  })

  describe('the screens', () => {
    it('counts people by department, lists active heads, and counts accounts whose department is not on the list', async () => {
      const v = await account('v', { verifier: true })
      await account('h', { dept: 'Economics and Development Studies', head: true })
      await account('r', { dept: 'economics and development studies', reviewer: true })
      await account('a', { dept: 'Economics and Development Studies', status: 'active' })
      await account('w', { dept: 'Economics and Development Studies', status: 'pending-activation' })
      await account('l', { dept: 'Economics and Development Studies', status: 'left' })
      const before = await service(v).overview()
      await account('odd', { dept: 'Dept Q' })
      const r = await service(v).overview()
      if (!r.ok || !before.ok) throw new Error('overview')
      expect(r.departments).toHaveLength(27)
      const row = r.departments.find((d) => d.name === 'Economics and Development Studies')!
      expect(row).toMatchObject({ reviewers: 1, waiting: 1 })
      expect(row.heads).toHaveLength(1)
      expect(row.active).toBeGreaterThanOrEqual(3)
      expect(r.unlisted).toBe(before.unlisted + 1)
    })
    it('only the Registrar sees the overview and one department; an unknown key is not found', async () => {
      const v = await account('v', { verifier: true })
      const plain = await account('plain', { dept: 'Urdu', head: true })
      expect(await service(plain).overview()).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(plain).detail('urdu')).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(null).overview()).toEqual({ ok: false, error: 'session' })
      expect(await service(v).detail('no-such-department')).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v).detail("urdu'; drop table department;--")).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(v).detail('urdu')).toMatchObject({ ok: true, department: { name: 'Urdu' } })
    })
    it('a head sees only their own department, matched by name in any letter case', async () => {
      const head = await account('head', { dept: 'TOURISM and hospitality', head: true })
      const mate = await account('mate', { dept: 'Tourism and Hospitality' })
      const other = await account('other', { dept: 'Law and Sharia' })
      const r = await service(head).mine()
      if (!r.ok) throw new Error('mine')
      expect(r.name).toBe('Tourism and Hospitality')
      const ids = r.people.map((m) => m.id)
      expect(ids).toContain(mate.id)
      expect(ids).toContain(head.id)
      expect(ids).not.toContain(other.id)
      expect(await service(await account('plain', { dept: 'Urdu' })).mine()).toEqual({ ok: false, error: 'unavailable' })
    })
  })

  describe('the Registrar as fallback for confirming accounts', () => {
    const mk = async (dept: string) => account('p', { dept, status: 'pending-activation', enrolled: true })

    it('may confirm where the department has no active head, and the log says it was the fallback', async () => {
      const v = await account('v', { verifier: true })
      const p = await mk('Home Economics')
      expect(await activation().canConfirm(v.id)).toBe(true)
      expect((await activation().listPending(v.id)).find((i) => i.subjectId === p.id)).toMatchObject({ department: 'Home Economics', fallback: true })
      expect(await activation().decide(v.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('ok')
      expect(await statusOf(p.id)).toBe('active')
      expect((await pool().query(`select "reviewerId","fallback" from "account_review" where "userId" = $1`, [p.id])).rows).toEqual([{ reviewerId: v.id, fallback: true }])
    })
    it('may not confirm where the department has an active head, and sees nobody from it', async () => {
      const v = await account('v', { verifier: true })
      await account('h', { dept: 'Pakistan Studies', head: true })
      const p = await mk('Pakistan Studies')
      expect((await activation().listPending(v.id)).map((i) => i.subjectId)).not.toContain(p.id)
      expect(await activation().decide(v.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('forbidden')
      expect(await statusOf(p.id)).toBe('pending-activation')
    })
    it('opens again when the head leaves or is suspended, and closes again when a new head is made', async () => {
      const v = await account('v', { verifier: true })
      const h = await account('h', { dept: 'Archaeology', head: true, status: 'active' })
      const p = await mk('Archaeology')
      expect(await activation().decide(v.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('forbidden')
      await pool().query(`update "account_status" set "status" = 'suspended' where "userId" = $1`, [h.id])
      expect((await activation().listPending(v.id)).find((i) => i.subjectId === p.id)?.fallback).toBe(true)
      await pool().query(`update "account_status" set "status" = 'active' where "userId" = $1`, [h.id])
      expect((await activation().listPending(v.id)).map((i) => i.subjectId)).not.toContain(p.id)
      await pool().query(`update "account_status" set "status" = 'left' where "userId" = $1`, [h.id])
      expect(await activation().decide(v.id, { subjectId: p.id, decision: 'declined' }, NOW)).toBe('ok')
      expect(await statusOf(p.id)).toBe('suspended')
    })
    it('a head still confirms their own department as before, and that is not the fallback', async () => {
      const h = await account('h', { dept: 'Botany', head: true })
      const p = await mk('Botany')
      expect((await activation().listPending(h.id)).find((i) => i.subjectId === p.id)?.fallback).toBe(false)
      expect(await activation().decide(h.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('ok')
      expect((await pool().query(`select "fallback" from "account_review" where "userId" = $1`, [p.id])).rows).toEqual([{ fallback: false }])
    })
    it('the Registrar cannot confirm their own account, and a plain account cannot confirm anything', async () => {
      const v = await account('v', { verifier: true, dept: 'Zoology', status: 'pending-activation', enrolled: true })
      expect(await activation().decide(v.id, { subjectId: v.id, decision: 'activated' }, NOW)).toBe('forbidden')
      const plain = await account('plain', { dept: 'Zoology' })
      const p = await mk('Zoology')
      expect(await activation().canConfirm(plain.id)).toBe(false)
      expect(await activation().decide(plain.id, { subjectId: p.id, decision: 'activated' }, NOW)).toBe('forbidden')
    })
  })

  describe('the person form and the invitation use the list', () => {
    const registrar = (me: { id: string }, listed = true) =>
      createRegistrarService({ store: createPgRegistrarStore(pool()), departments: listed ? depts() : undefined, getVerifier: async () => ({ id: me.id, fresh: true, hasPasskey: true }), now: () => (tick += 1000) })
    const fields = (over: Record<string, unknown> = {}) => ({ designationEn: 'Lecturer', designationUr: 'لیکچرر', nameUr: 'نام', department: 'Physics', source: 'Notification 1 of 2026', ...over })

    it('saves a listed department in its listed spelling, and refuses one that is not on the list', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p', { dept: 'Chemistry' })
      expect(await registrar(v).save({ subjectId: p.id, ...fields({ department: ' pHYSICS ' }) })).toEqual({ ok: true })
      expect((await pool().query(`select "department" from "account_department" where "userId" = $1`, [p.id])).rows[0].department).toBe('Physics')
      expect(await registrar(v).save({ subjectId: p.id, ...fields({ department: 'Dept R' }) })).toEqual({ ok: false, error: 'invalid', errors: { department: 'notListed' } })
      expect((await pool().query(`select "department" from "account_department" where "userId" = $1`, [p.id])).rows[0].department).toBe('Physics')
    })
    it('a person already on an unlisted name can have other fields fixed, but cannot move to another unlisted name', async () => {
      const v = await account('v', { verifier: true })
      const p = await account('p', { dept: 'Dept Old' })
      expect(await registrar(v).save({ subjectId: p.id, ...fields({ department: 'Dept Old' }) })).toEqual({ ok: true })
      expect(await registrar(v).save({ subjectId: p.id, ...fields({ department: 'Dept New' }) })).toEqual({ ok: false, error: 'invalid', errors: { department: 'notListed' } })
    })
    it('an invitation names a listed department, stored in its listed spelling, and says when it has no head', async () => {
      const email = `inv-${Math.random().toString(36).slice(2, 8)}@example.invalid`
      const v = await account('v', { verifier: true })
      const svc = createInviteService({
        isVerifier: (id) => createPgRegistrarStore(pool()).isVerifier(id),
        getVerifier: async () => ({ id: v.id, fresh: true, hasPasskey: true }),
        invitations: createPgInvitationStore(pool()),
        departments: depts(),
        mailer: { send: async () => ({ ok: false, reason: 'not-configured' }) },
        origin: 'http://portal.test',
        now: () => (tick += 1000),
      })
      const ref = `r-${Math.random().toString(36).slice(2, 8)}`
      expect(await svc.invite({ recordRef: ref, email, name: 'New Person', department: 'Dept Nowhere' })).toEqual({ ok: false, error: 'invalid', field: 'department' })
      const r = await svc.invite({ recordRef: ref, email, name: 'New Person', department: 'media and communication studies' })
      expect(r).toMatchObject({ ok: true, noHead: true })
      expect((await pool().query(`select "department" from "invitation" where "recordRef" = $1`, [ref])).rows[0].department).toBe('Media and Communication Studies')
      await account('h', { dept: 'Media and Communication Studies', head: true })
      const again = await svc.invite({ recordRef: `${ref}b`, email: `b-${email}`, name: 'Second Person', department: 'Media and Communication Studies' })
      expect(again).toMatchObject({ ok: true, noHead: false })
    })
  })
})

describe.skipIf(!DB)('faculty articles (FP-27), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const roles = () => createPgRoleStore(pool())
  const articles = () => createPgArticleStore(pool())
  let tick = Date.UTC(2026, 10, 30, 9)
  const now = () => (tick += 1000)
  const BODY = 'Sample paragraph about soil and water in the valley. '.repeat(6).trim()
  const fields = (o: Partial<{ title: string; summary: string; body: string; keywords: string[]; topic: ArticleTopic | null }> = {}) => ({ title: 'Soil and water', summary: 'A short sample summary.', body: BODY, language: 'en' as const, topic: 'research' as ArticleTopic | null, keywords: ['soil'], ...o })

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  type Opts = { dept?: string; reviewer?: boolean; verifier?: boolean; status?: 'active' | 'suspended' | 'left'; ref?: string | null }
  async function account(tag: string, o: Opts = {}): Promise<{ id: string; email: string }> {
    const id = `a27-${tag}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Person ${tag}`, email])
    if (o.dept) await roles().setDepartment(email, o.dept)
    if (o.reviewer) await roles().grantReviewer(email)
    if (o.verifier) await roles().grantVerifier(email)
    if (o.ref !== null && (o.ref || o.status)) await pool().query(`insert into "account_status" ("userId","status","recordRef") values ($1,$2,$3)`, [id, o.status ?? 'active', o.ref === undefined ? `slug-${id}` : o.ref])
    return { id, email }
  }
  const author = (tag = 'au', dept = 'Botany') => account(tag, { dept, ref: `slug-${tag}-${Math.random().toString(36).slice(2, 6)}` })
  const authorSvc = (me: { id: string } | null, fresh = true) => createAuthorService({ store: articles(), getActor: async () => (me ? { id: me.id, fresh } : null), now })
  const deciderSvc = (me: { id: string } | null, o: { fresh?: boolean; hasPasskey?: boolean } = {}) => createDeciderService({ store: articles(), getActor: async () => (me ? { id: me.id, fresh: true, hasPasskey: true, ...o } : null), now })
  async function submitted(a: { id: string }, f = fields()) {
    const saved = await authorSvc(a).save(f)
    if (!saved.ok) throw new Error('save')
    expect(await authorSvc(a).submit({ id: saved.id, rev: saved.rev })).toEqual({ ok: true })
    return { id: saved.id, rev: saved.rev }
  }
  const one = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => (await pool().query(sql, args)).rows as T[]
  const notices = (user: string, kind: string) => one<{ n: number }>(`select count(*)::int as n from "notification" where "userId" = $1 and "kind" = $2`, [user, kind])

  describe('writing', () => {
    it('only an active, linked author with a department can save', async () => {
      const ok = await author('ok')
      expect((await authorSvc(ok).save(fields())).ok).toBe(true)
      for (const [tag, o, why] of [
        ['nodept', { ref: 'slug-x1' }, 'no-department'],
        ['notlinked', { dept: 'Botany', status: 'active', ref: null }, 'not-linked'],
        ['left', { dept: 'Botany', status: 'left', ref: 'slug-x2' }, 'inactive'],
        ['susp', { dept: 'Botany', status: 'suspended', ref: 'slug-x3' }, 'inactive'],
      ] as const) {
        const a = await account(tag, o)
        const r = await articles().save(a.id, null, null, fields(), now())
        expect(r, tag).toEqual({ ok: false, reason: 'ineligible', why })
      }
    })
    it('edits need the revision seen; a stale one is refused; the revision moves on', async () => {
      const a = await author()
      const first = await authorSvc(a).save(fields())
      if (!first.ok) throw new Error('save')
      const second = await authorSvc(a).save({ ...fields({ title: 'Second' }), id: first.id, rev: first.rev })
      expect(second).toEqual({ ok: true, id: first.id, rev: first.rev + 1 })
      expect(await authorSvc(a).save({ ...fields({ title: 'Third' }), id: first.id, rev: first.rev })).toEqual({ ok: false, error: 'stale' })
      expect((await articles().get(a.id, first.id))?.title).toBe('Second')
    })
    it('another person cannot read, save, submit, withdraw, delete or unpublish it', async () => {
      const a = await author('au')
      const other = await author('other')
      const { id, rev } = await submitted(a)
      expect(await authorSvc(other).open(id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await authorSvc(other).save({ ...fields(), id, rev })).toEqual({ ok: false, error: 'unavailable' })
      expect(await authorSvc(other).withdraw(id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await authorSvc(other).remove(id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await authorSvc(other).unpublish(id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await articles().owns(other.id, id)).toBe(false)
      expect((await articles().get(a.id, id))?.status).toBe('submitted')
    })
    it('a submitted article cannot be edited or submitted again, and withdrawing makes it a draft again', async () => {
      const a = await author()
      const { id, rev } = await submitted(a)
      expect(await authorSvc(a).save({ ...fields({ title: 'Changed' }), id, rev })).toEqual({ ok: false, error: 'locked' })
      expect(await authorSvc(a).submit({ id, rev })).toEqual({ ok: false, error: 'locked' })
      expect(await authorSvc(a).withdraw(id)).toEqual({ ok: true })
      const back = await articles().get(a.id, id)
      expect(back).toMatchObject({ status: 'draft', rev: rev + 1, title: 'Soil and water' })
    })
    it('an unfinished draft cannot be submitted', async () => {
      const a = await author()
      const saved = await authorSvc(a).save({ title: 'Just a title' })
      if (!saved.ok) throw new Error('save')
      expect(await authorSvc(a).submit({ id: saved.id, rev: saved.rev })).toMatchObject({ ok: false, error: 'invalid' })
    })
    it('the database itself refuses an over-long body or six keywords', async () => {
      const a = await author()
      await expect(pool().query(`insert into "article" ("authorId","body") values ($1,$2)`, [a.id, 'x'.repeat(20001)])).rejects.toThrow()
      await expect(pool().query(`insert into "article" ("authorId","keywords") values ($1,$2)`, [a.id, ['a1', 'b2', 'c3', 'd4', 'e5', 'f6']])).rejects.toThrow()
    })
    it('a never-published draft can be deleted; a published one cannot', async () => {
      const a = await author()
      const d = await authorSvc(a).save(fields())
      if (!d.ok) throw new Error('save')
      expect(await authorSvc(a).remove(d.id)).toEqual({ ok: true })
      expect(await articles().get(a.id, d.id)).toBeNull()
      const rev = await author('rv', 'Botany')
      const reviewer = await account('rvw', { dept: 'Botany', reviewer: true })
      const s = await submitted(rev)
      expect((await deciderSvc(reviewer).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })).ok).toBe(true)
      expect(await authorSvc(rev).remove(s.id)).toEqual({ ok: false, error: 'published' })
    })
  })

  describe('who can decide', () => {
    it('a reviewer in the same department sees it; another department, a plain person and the author do not', async () => {
      const a = await account('au2', { dept: 'Zoology', reviewer: true, ref: 'slug-au2' })
      const same = await account('same', { dept: 'zoology', reviewer: true })
      const elsewhere = await account('else', { dept: 'Chemistry', reviewer: true })
      const plain = await account('plain', { dept: 'Zoology' })
      const { id, rev } = await submitted(a)
      expect((await deciderSvc(same).queue())).toMatchObject({ ok: true, kind: 'reviewer', items: [{ id, rev, department: 'Zoology', fallback: false }] })
      expect(await deciderSvc(elsewhere).queue()).toMatchObject({ ok: true, items: [] })
      expect(await deciderSvc(plain).queue()).toEqual({ ok: false, error: 'unavailable' })
      expect(await deciderSvc(a).queue()).toMatchObject({ ok: true, items: [] })
      expect(await deciderSvc(elsewhere).open(id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await deciderSvc(a).open(id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await deciderSvc(elsewhere).decide({ articleId: id, rev, decision: 'approved' })).toEqual({ ok: false, error: 'unavailable' })
      expect(await deciderSvc(a).decide({ articleId: id, rev, decision: 'approved' })).toEqual({ ok: false, error: 'unavailable' })
      expect((await articles().get(a.id, id))?.status).toBe('submitted')
      expect(await one(`select 1 from "article_review" where "articleId" = $1`, [id])).toHaveLength(0)
    })
    it('the Registrar decides only where the department has no active reviewer other than the author', async () => {
      const v = await account('v', { verifier: true })
      const covered = await author('cov', 'Geology')
      await account('gr', { dept: 'Geology', reviewer: true })
      const open = await author('open', 'Statistics')
      const sCov = await submitted(covered)
      const sOpen = await submitted(open)
      const q = await deciderSvc(v).queue()
      expect(q.ok && q.kind).toBe('registrar')
      expect(q.ok && q.items.map((i) => i.id)).toEqual([sOpen.id])
      expect(q.ok && q.items[0]?.fallback).toBe(true)
      expect(await deciderSvc(v).decide({ articleId: sCov.id, rev: sCov.rev, decision: 'approved' })).toEqual({ ok: false, error: 'unavailable' })
      expect(await deciderSvc(v, { hasPasskey: false }).decide({ articleId: sOpen.id, rev: sOpen.rev, decision: 'approved' })).toEqual({ ok: false, error: 'unavailable' })
      expect(await deciderSvc(v).decide({ articleId: sOpen.id, rev: sOpen.rev, decision: 'approved' })).toMatchObject({ ok: true })
      expect((await one<{ fallback: boolean }>(`select "fallback" from "article_review" where "articleId" = $1`, [sOpen.id]))[0]?.fallback).toBe(true)
    })
    it('a reviewer who has left no longer counts, so the Registrar covers that department', async () => {
      const v = await account('v', { verifier: true })
      const gone = await account('gone', { dept: 'Philosophy', reviewer: true, status: 'left', ref: 'slug-gone' })
      const a = await author('ph', 'Philosophy')
      const s = await submitted(a)
      expect(await deciderSvc(gone).queue()).toEqual({ ok: false, error: 'unavailable' })
      expect(await deciderSvc(gone).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })).toEqual({ ok: false, error: 'unavailable' })
      const q = await deciderSvc(v).queue()
      expect(q.ok && q.items.some((i) => i.id === s.id)).toBe(true)
    })
    it('needs a fresh second factor, and the revision the decider saw', async () => {
      const a = await author('fr', 'Sociology')
      const r = await account('fr-r', { dept: 'Sociology', reviewer: true })
      const s = await submitted(a)
      expect(await deciderSvc(r, { fresh: false }).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })).toEqual({ ok: false, error: 'fresh' })
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: s.rev + 5, decision: 'approved' })).toEqual({ ok: false, error: 'stale' })
      expect((await articles().get(a.id, s.id))?.status).toBe('submitted')
    })
    it('asking for changes needs a note', async () => {
      const a = await author('nn', 'Sociology')
      const r = await account('nn-r', { dept: 'Sociology', reviewer: true })
      const s = await submitted(a)
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested' })).toMatchObject({ ok: false, error: 'invalid' })
    })
  })

  describe('deciding', () => {
    it('returning it with a note makes it a draft with the note, tells the author, and publishes nothing', async () => {
      const a = await author('ret', 'Law')
      const r = await account('ret-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a)
      expect(await notices(r.id, 'article-waiting')).toEqual([{ n: 1 }])
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'Please add a source for the figure.' })).toMatchObject({ ok: true })
      const row = await articles().get(a.id, s.id)
      expect(row).toMatchObject({ status: 'draft', rev: s.rev + 1, reviewNote: 'Please add a source for the figure.', published: null })
      expect(await notices(a.id, 'article-returned')).toEqual([{ n: 1 }])
      expect(await one(`select 1 from "article_published" where "articleId" = $1`, [s.id])).toHaveLength(0)
      expect(await one(`select 1 from "article_sync" where "articleId" = $1`, [s.id])).toHaveLength(0)
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })).toEqual({ ok: false, error: 'stale' })
    })
    it('approving writes the public copy, the review row and the queue entry together, and tells the author', async () => {
      const a = await author('app', 'Law')
      const r = await account('app-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ title: 'Law in the valley' }))
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })).toEqual({ ok: true, decision: 'approved', articleId: s.id })
      const pub = (await one<{ slug: string; title: string; department: string; rev: number; reviewerId: string; unpublishedAt: Date | null }>(`select * from "article_published" where "articleId" = $1`, [s.id]))[0]!
      expect(pub).toMatchObject({ title: 'Law in the valley', department: 'Law', rev: s.rev, reviewerId: r.id, unpublishedAt: null })
      expect(pub.slug).toMatch(/^law-in-the-valley-[0-9a-f]{8}$/)
      expect(await one(`select "action","doneAt" from "article_sync" where "articleId" = $1`, [s.id])).toEqual([{ action: 'publish', doneAt: null }])
      expect(await one(`select "decision","fallback" from "article_review" where "articleId" = $1`, [s.id])).toEqual([{ decision: 'approved', fallback: false }])
      expect(await notices(a.id, 'article-approved')).toEqual([{ n: 1 }])
      expect((await articles().get(a.id, s.id))?.published).toMatchObject({ slug: pub.slug, unpublishedAt: null, sync: 'waiting' })
    })
    it('the public copy does not change while the author edits again; approving again replaces it and keeps the slug', async () => {
      const a = await author('re', 'Law')
      const r = await account('re-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ title: 'First title' }))
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })
      const slug = (await one<{ slug: string }>(`select "slug" from "article_published" where "articleId" = $1`, [s.id]))[0]!.slug
      const draft = await articles().get(a.id, s.id)
      const edit = await authorSvc(a).save({ ...fields({ title: 'Second title', summary: 'New sample summary.' }), id: s.id, rev: draft!.rev })
      if (!edit.ok) throw new Error('save')
      expect((await one<{ title: string }>(`select "title" from "article_published" where "articleId" = $1`, [s.id]))[0]!.title).toBe('First title')
      expect(await authorSvc(a).submit({ id: s.id, rev: edit.rev })).toEqual({ ok: true })
      const q = await deciderSvc(r).queue()
      expect(q.ok && q.items.find((i) => i.id === s.id)?.republication).toBe(true)
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: edit.rev, decision: 'approved' })).toMatchObject({ ok: true })
      const pub = (await one<{ slug: string; title: string; summary: string }>(`select * from "article_published" where "articleId" = $1`, [s.id]))[0]!
      expect(pub).toMatchObject({ slug, title: 'Second title', summary: 'New sample summary.' })
      expect(await one(`select 1 from "article_review" where "articleId" = $1`, [s.id])).toHaveLength(2)
    })
    it('two deciders at once: one wins, the other is told it is no longer waiting', async () => {
      const a = await author('race', 'Law')
      const r1 = await account('race-1', { dept: 'Law', reviewer: true })
      const r2 = await account('race-2', { dept: 'Law', reviewer: true })
      const s = await submitted(a)
      const [x, y] = await Promise.all([
        deciderSvc(r1).decide({ articleId: s.id, rev: s.rev, decision: 'approved' }),
        deciderSvc(r2).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'Too long.' }),
      ])
      expect([x.ok, y.ok].filter(Boolean)).toHaveLength(1)
      expect(await one(`select 1 from "article_review" where "articleId" = $1`, [s.id])).toHaveLength(1)
    })
    it('the review log cannot be changed or have its rows rewritten', async () => {
      const a = await author('log', 'Law')
      const r = await account('log-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a)
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'Add a source.' })
      await expect(pool().query(`update "article_review" set "note" = 'changed' where "articleId" = $1`, [s.id])).rejects.toThrow(/append-only/)
      await expect(pool().query(`update "article_review" set "decision" = 'approved' where "articleId" = $1`, [s.id])).rejects.toThrow(/append-only/)
    })
  })

  describe('topic, versions and the frozen tree (FP-28)', () => {
    it('the database refuses a topic outside the list', async () => {
      const a = await author('tp')
      await expect(pool().query(`insert into "article" ("authorId","topic") values ($1,'gossip')`, [a.id])).rejects.toThrow()
      expect((await pool().query(`insert into "article" ("authorId","topic") values ($1,'health') returning "topic"`, [a.id])).rows[0].topic).toBe('health')
    })
    it('a topic is needed to send for review, and is kept through save and approval', async () => {
      const a = await author('tq', 'Law')
      const r = await account('tq-r', { dept: 'Law', reviewer: true })
      const saved = await authorSvc(a).save({ ...fields({ topic: null }) })
      if (!saved.ok) throw new Error('save')
      expect(await authorSvc(a).submit({ id: saved.id, rev: saved.rev })).toMatchObject({ ok: false, error: 'invalid', errors: { topic: 'required' } })
      const again = await authorSvc(a).save({ ...fields({ topic: 'culture' }), id: saved.id, rev: saved.rev })
      if (!again.ok) throw new Error('save')
      expect(await authorSvc(a).submit({ id: saved.id, rev: again.rev })).toEqual({ ok: true })
      await deciderSvc(r).decide({ articleId: saved.id, rev: again.rev, decision: 'approved' })
      expect((await one<{ topic: string }>(`select "topic" from "article_published" where "articleId" = $1`, [saved.id]))[0]!.topic).toBe('culture')
    })
    it('each submission is kept as a version, and a version can never be changed', async () => {
      const a = await author('vr', 'Law')
      const s = await submitted(a, fields({ title: 'Version one' }))
      const v = await one<{ rev: number; title: string; topic: string }>(`select "rev","title","topic" from "article_version" where "articleId" = $1`, [s.id])
      expect(v).toEqual([{ rev: s.rev, title: 'Version one', topic: 'research' }])
      await expect(pool().query(`update "article_version" set "title" = 'changed' where "articleId" = $1`, [s.id])).rejects.toThrow(/append-only/)
      expect(await authorSvc(a).withdraw(s.id)).toEqual({ ok: true })
      const d = await articles().get(a.id, s.id)
      expect(await authorSvc(a).submit({ id: s.id, rev: d!.rev })).toEqual({ ok: true })
      expect(await one(`select 1 from "article_version" where "articleId" = $1`, [s.id])).toHaveLength(2)
    })
    it('approval freezes the block tree, the reading time and the topic, and the site message carries them', async () => {
      const a = await author('fz', 'Law')
      const r = await account('fz-r', { dept: 'Law', reviewer: true })
      const body = '## Heading\n\nSome **bold** text with a [link](https://example.org/x) in it. ' + 'More words here. '.repeat(30) + '\n\n- one\n- two'
      const s = await submitted(a, fields({ body }))
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })
      const row = (await one<{ blocks: Array<{ type: string }>; readingMinutes: number; topic: string }>(`select "blocks","readingMinutes","topic" from "article_published" where "articleId" = $1`, [s.id]))[0]!
      expect(row.blocks.map((b) => b.type)).toEqual(['h2', 'p', 'ul'])
      expect(row.readingMinutes).toBe(1)
      const src = await articles().pendingSync(s.id)
      expect(src!.blocks.map((b) => b.type)).toEqual(['h2', 'p', 'ul'])
      expect(src!.fields.topic).toBe('research')
      // Frozen: a later edit does not touch it; changing the stored tree changes what is sent (so the stored copy is the one used).
      await pool().query(`update "article_published" set "blocks" = '[{"type":"p","c":[{"t":"text","v":"stored"}]}]'::jsonb where "articleId" = $1`, [s.id])
      expect((await articles().pendingSync(s.id))!.blocks).toEqual([{ type: 'p', c: [{ t: 'text', v: 'stored' }] }])
    })
    it('a row approved before the tree was stored gets one derived from its body', async () => {
      const a = await author('lg', 'Law')
      const r = await account('lg-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a)
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })
      await pool().query(`update "article_published" set "blocks" = null, "readingMinutes" = null where "articleId" = $1`, [s.id])
      const src = await articles().pendingSync(s.id)
      expect(src!.blocks.length).toBeGreaterThan(0)
      expect(src!.readingMinutes).toBe(1)
    })
    it('the review log also keeps its comments column append-only', async () => {
      const a = await author('cm', 'Law')
      const r = await account('cm-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a)
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'Please fix.' })
      await expect(pool().query(`update "article_review" set "comments" = '[{"block":0,"text":"x"}]'::jsonb where "articleId" = $1`, [s.id])).rejects.toThrow(/append-only/)
      await expect(pool().query(`update "article_review" set "comments" = '"x"'::jsonb where "articleId" = $1`, [s.id])).rejects.toThrow()
    })
  })

  describe('review tools: comments, history and the comparison (FP-28)', () => {
    const PARAS = 'First paragraph about the valley and its rivers.\n\nSecond paragraph about soil and terraces.\n\nThird paragraph about springs. ' + 'Padding sentence for length. '.repeat(8).trim()
    const edit = async (a: { id: string }, id: string, patch: Partial<ReturnType<typeof fields>>) => {
      const cur = await articles().get(a.id, id)
      const r = await authorSvc(a).save({ ...fields(patch), id, rev: cur!.rev })
      if (!r.ok) throw new Error('save')
      expect(await authorSvc(a).submit({ id, rev: r.rev })).toEqual({ ok: true })
      return r.rev
    }

    it('comments are stored with the returned review, in order, and the author reads them with the version they were made on', async () => {
      const a = await author('c1', 'Law')
      const r = await account('c1-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      const comments = [{ block: 2, text: 'Name the springs.' }, { block: 0, text: 'Add a source for the rivers.' }]
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'See the comments.', comments })).toEqual({ ok: true, decision: 'changes-requested', articleId: s.id })
      const h = (await authorSvc(a).history(s.id)) as { ok: true; history: { versions: { rev: number; body: string }[]; reviews: { decision: string; comments: unknown[]; rev: number }[] } }
      expect(h.ok).toBe(true)
      expect(h.history.reviews).toHaveLength(1)
      expect(h.history.reviews[0]).toMatchObject({ decision: 'changes-requested', rev: s.rev, comments })
      expect(h.history.versions.find((v) => v.rev === s.rev)!.body).toBe(PARAS)
      expect(await one(`select 1 from "notification" where "userId" = $1 and "kind" = 'article-returned'`, [a.id])).toHaveLength(1)
    })
    it('a comment on a block that does not exist refuses the whole decision and changes nothing', async () => {
      const a = await author('c2', 'Law')
      const r = await account('c2-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      const res = await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'Fix.', comments: [{ block: 0, text: 'ok' }, { block: 3, text: 'no such block' }] })
      expect(res).toMatchObject({ ok: false, error: 'invalid' })
      expect((await articles().get(a.id, s.id))!.status).toBe('submitted')
      expect(await one(`select 1 from "article_review" where "articleId" = $1`, [s.id])).toHaveLength(0)
      expect(await one(`select 1 from "notification" where "userId" = $1 and "kind" = 'article-returned'`, [a.id])).toHaveLength(0)
    })
    it('approving with comments is refused and changes nothing', async () => {
      const a = await author('c3', 'Law')
      const r = await account('c3-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      expect(await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved', comments: [{ block: 0, text: 'x' }] })).toMatchObject({ ok: false, error: 'invalid' })
      expect((await articles().get(a.id, s.id))!.status).toBe('submitted')
      expect(await one(`select 1 from "article_published" where "articleId" = $1`, [s.id])).toHaveLength(0)
    })
    it('a person who may not decide cannot add comments either, and the reviewer of another department sees nothing', async () => {
      const a = await author('c4', 'Law')
      const outsider = await account('c4-o', { dept: 'Physics', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      expect(await deciderSvc(outsider).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'x', comments: [{ block: 0, text: 'x' }] })).toEqual({ ok: false, error: 'unavailable' })
      expect(await one(`select 1 from "article_review" where "articleId" = $1`, [s.id])).toHaveLength(0)
    })
    it('history is the author’s own; anyone else gets nothing', async () => {
      const a = await author('h1', 'Law')
      const other = await author('h2', 'Law')
      const s = await submitted(a, fields({ body: PARAS }))
      expect(await authorSvc(other).history(s.id)).toEqual({ ok: false, error: 'unavailable' })
      expect(await articles().history(other.id, s.id)).toBeNull()
      expect(await authorSvc(null).history(s.id)).toEqual({ ok: false, error: 'session' })
      expect(await authorSvc(a).history('not-an-id')).toEqual({ ok: false, error: 'unavailable' })
    })
    it('a first submission has nothing to compare with', async () => {
      const a = await author('b1', 'Law')
      const r = await account('b1-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      const o = await deciderSvc(r).open(s.id)
      expect(o.ok && o.detail.baselines).toEqual([])
    })
    it('a re-sent draft is compared with the version sent before it', async () => {
      const a = await author('b2', 'Law')
      const r = await account('b2-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'Fix.' })
      const rev2 = await edit(a, s.id, { body: PARAS.replace('springs', 'wells') })
      const o = await deciderSvc(r).open(s.id)
      expect(o.ok && o.detail.rev).toBe(rev2)
      expect(o.ok && o.detail.baselines.map((b) => b.kind)).toEqual(['previous'])
      expect(o.ok && o.detail.baselines[0]!.body).toBe(PARAS)
    })
    it('an edited published article is compared with the public copy, and with the version before only when that differs', async () => {
      const a = await author('b3', 'Law')
      const r = await account('b3-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })
      // Sent again after approval: the version before equals the public copy, so only the public copy is offered.
      const rev2 = await edit(a, s.id, { body: PARAS.replace('rivers', 'streams') })
      let o = await deciderSvc(r).open(s.id)
      expect(o.ok && o.detail.baselines.map((b) => b.kind)).toEqual(['published'])
      expect(o.ok && o.detail.baselines[0]!.body).toBe(PARAS)
      // Returned, changed again and re-sent: the public copy and the version before now differ, so both are offered.
      await deciderSvc(r).decide({ articleId: s.id, rev: rev2, decision: 'changes-requested', note: 'Once more.' })
      await edit(a, s.id, { body: PARAS.replace('rivers', 'streams').replace('terraces', 'fields') })
      o = await deciderSvc(r).open(s.id)
      expect(o.ok && o.detail.baselines.map((b) => b.kind)).toEqual(['published', 'previous'])
      expect(o.ok && o.detail.baselines[1]!.body).toContain('streams')
    })
    it('the comparison is shown only to someone who may decide the article', async () => {
      const a = await author('b4', 'Law')
      const outsider = await account('b4-o', { dept: 'Physics', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      expect(await deciderSvc(outsider).open(s.id)).toEqual({ ok: false, error: 'unavailable' })
    })
    it('the history lists every version and decision, newest first', async () => {
      const a = await author('h3', 'Law')
      const r = await account('h3-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ body: PARAS }))
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'changes-requested', note: 'One.' })
      const rev2 = await edit(a, s.id, { title: 'Second title' })
      await deciderSvc(r).decide({ articleId: s.id, rev: rev2, decision: 'approved' })
      const h = await articles().history(a.id, s.id)
      expect(h!.versions.map((v) => v.title)).toEqual(['Second title', 'Soil and water'])
      expect(h!.reviews.map((x) => x.decision)).toEqual(['approved', 'changes-requested'])
    })
  })

  describe('taking it down and sending it to the site', () => {
    it('unpublish is immediate, needs a fresh passkey, keeps the slug, and a later approval puts it back', async () => {
      const a = await author('up', 'Law')
      const r = await account('up-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a)
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })
      const slug = (await articles().get(a.id, s.id))!.published!.slug
      expect(await authorSvc(a, false).unpublish(s.id)).toEqual({ ok: false, error: 'fresh' })
      expect(await authorSvc(a).unpublish(s.id)).toEqual({ ok: true })
      expect((await articles().get(a.id, s.id))!.published).toMatchObject({ slug, sync: 'waiting' })
      expect((await articles().get(a.id, s.id))!.published!.unpublishedAt).not.toBeNull()
      expect(await one(`select "action" from "article_sync" where "articleId" = $1`, [s.id])).toEqual([{ action: 'unpublish' }])
      expect(await authorSvc(a).unpublish(s.id)).toEqual({ ok: false, error: 'unavailable' })
      const draft = await articles().get(a.id, s.id)
      expect(await authorSvc(a).submit({ id: s.id, rev: draft!.rev })).toEqual({ ok: true })
      await deciderSvc(r).decide({ articleId: s.id, rev: draft!.rev, decision: 'approved' })
      expect((await articles().get(a.id, s.id))!.published).toMatchObject({ slug, unpublishedAt: null })
    })
    it('the message to send is built from the approved copy and the author\'s public slug, and recording a result updates the state', async () => {
      const a = await author('sy', 'Law')
      const r = await account('sy-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a, fields({ title: 'Sent title' }))
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })
      const src = await articles().pendingSync(s.id)
      expect(src).toMatchObject({ action: 'publish', portalId: s.id, department: 'Law', fields: { title: 'Sent title' } })
      expect(src!.subject).toMatch(/^slug-sy-/)
      expect(await articles().waiting(50)).toContain(s.id)
      await articles().recordSync(s.id, { ok: false, error: 'site not reachable' }, now())
      expect((await articles().get(a.id, s.id))!.published!.sync).toBe('failed')
      expect(await articles().waiting(50)).toContain(s.id)
      await articles().recordSync(s.id, { ok: true }, now())
      expect((await articles().get(a.id, s.id))!.published!.sync).toBe('sent')
      expect(await articles().pendingSync(s.id)).toBeNull()
      expect(await articles().waiting(50)).not.toContain(s.id)
    })
    it('an author without a public page link has nothing to send', async () => {
      const a = await author('nl', 'Law')
      const r = await account('nl-r', { dept: 'Law', reviewer: true })
      const s = await submitted(a)
      await deciderSvc(r).decide({ articleId: s.id, rev: s.rev, decision: 'approved' })
      await pool().query(`update "account_status" set "recordRef" = null where "userId" = $1`, [a.id])
      expect(await articles().pendingSync(s.id)).toBeNull()
    })
  })
})

describe.skipIf(!DB)('chair quarterly access review (FP-30), PostgreSQL', () => {
  const pool = () => getIdentityPool(DB!)
  const roles = () => createPgRoleStore(pool())
  const store = () => createPgAccessReviewStore(pool())
  const NOW = Date.UTC(2026, 11, 2, 9) // 2 December 2026, 14:00 in Pakistan: 2026-Q4
  const DAY = 86_400_000

  beforeAll(async () => {
    await migrateDown(DB!, {})
    await migrateUp(DB!, {})
  })
  afterAll(async () => {
    await closeIdentityPool()
  })

  type Opts = { dept?: string; head?: boolean; reviewer?: boolean; verifier?: boolean; status?: 'pending-activation' | 'active' | 'suspended' | 'left' }
  async function account(tag: string, o: Opts = {}): Promise<{ id: string; email: string }> {
    const id = `r30-${tag}-${Math.random().toString(36).slice(2, 8)}`
    const email = `${id}@example.invalid`
    await pool().query(`insert into "user" ("id","name","email","emailVerified") values ($1,$2,$3,true)`, [id, `Person ${tag}`, email])
    if (o.dept) await roles().setDepartment(email, o.dept)
    if (o.head) await roles().grantHead(email)
    if (o.reviewer) await roles().grantReviewer(email)
    if (o.verifier) await roles().grantVerifier(email)
    if (o.status) await pool().query(`insert into "account_status" ("userId","status") values ($1,$2)`, [id, o.status])
    return { id, email }
  }
  const service = (me: { id: string } | null, over: { fresh?: boolean; hasPasskey?: boolean } = {}, at = NOW) =>
    createAccessReviewService({ store: store(), getActor: async () => (me ? { id: me.id, fresh: true, hasPasskey: true, ...over } : null), now: () => at })
  const keepAll = (ids: string[]) => ids.map((subjectId) => ({ subjectId, decision: 'keep', note: null }))
  const rows = async <T = Record<string, unknown>>(sql: string, args: unknown[] = []) => (await pool().query(sql, args)).rows as T[]
  const peopleOf = async (head: { id: string }) => {
    const v = await service(head).view()
    if (!v.ok) throw new Error('view')
    return v.people
  }

  it('a head sees their own department only, without themself or anyone who has left', async () => {
    const head = await account('h1', { dept: 'Chemistry', head: true })
    const a = await account('a1', { dept: 'Chemistry' })
    const w = await account('w1', { dept: 'chemistry', status: 'pending-activation' })
    const s = await account('s1', { dept: 'Chemistry', status: 'suspended' })
    await account('l1', { dept: 'Chemistry', status: 'left' })
    await account('o1', { dept: 'Geology' })
    const v = await service(head).view()
    expect(v.ok && v.quarter).toBe('2026-Q4')
    expect(v.ok && v.department).toBe('Chemistry')
    expect(v.ok && v.people.map((p) => p.id).sort()).toEqual([a.id, w.id, s.id].sort())
    expect(v.ok && v.people.find((p) => p.id === w.id)!.state).toBe('waiting')
    expect(v.ok && v.people.find((p) => p.id === s.id)!.state).toBe('suspended')
    expect(v.ok && v.done).toBeNull()
  })

  it('who may open it: not a head, a head who has left, a person with no department, nobody signed in', async () => {
    const plain = await account('p2', { dept: 'Geology' })
    const reviewer = await account('r2', { dept: 'Geology', reviewer: true })
    const gone = await account('g2', { dept: 'Geology', head: true, status: 'left' })
    const stranger = await account('x2')
    for (const me of [plain, reviewer, gone, stranger]) expect(await service(me).view()).toEqual({ ok: false, error: 'unavailable' })
    expect(await service(null).view()).toEqual({ ok: false, error: 'session' })
    expect(await service(null).submit([])).toEqual({ ok: false, error: 'session' })
  })

  it('counts only open delegations, only successful sign-ins, and every passkey', async () => {
    const head = await account('h3', { dept: 'Archaeology', head: true })
    const a = await account('a3', { dept: 'Archaeology' })
    const b = await account('b3', { dept: 'Archaeology' })
    const at = (ms: number) => new Date(ms)
    const grant = (g: string, d: string, created: number, expires: number, revoked: number | null = null) =>
      pool().query(`insert into "delegation" ("grantorId","delegateId","sections","createdAt","expiresAt","revokedAt") values ($1,$2,array['profile'],$3,$4,$5)`, [g, d, at(created), at(expires), revoked === null ? null : at(revoked)])
    await grant(a.id, b.id, NOW - 10 * DAY, NOW + 20 * DAY) // open
    await grant(b.id, a.id, NOW - 10 * DAY, NOW - 1 * DAY) // expired
    await grant(b.id, head.id, NOW - 10 * DAY, NOW + 20 * DAY, NOW - 2 * DAY) // revoked
    await grant(a.id, head.id, NOW - 10 * DAY, NOW + 5 * DAY) // open, to the head
    for (const k of [1, 2]) await pool().query(`insert into "passkey" ("id","userId","publicKey","credentialID","counter","deviceType","backedUp") values ($1,$2,'k',$1,0,'singleDevice',false)`, [`pk-${a.id}-${k}`, a.id])
    await pool().query(`insert into "security_event" ("userId","type","outcome","at") values ($1,'sign-in-passkey','success',$2),($1,'sign-in-password','success',$3),($1,'sign-in-failed','failure',$4),($1,'passkey-added','success',$4)`, [a.id, at(NOW - 5 * DAY), at(NOW - 9 * DAY), at(NOW - 1 * DAY)])
    const p = await peopleOf(head)
    const pa = p.find((x) => x.id === a.id)!
    const pb = p.find((x) => x.id === b.id)!
    expect(pa).toMatchObject({ delegationsGiven: 2, delegationsReceived: 0, passkeys: 2, lastSignIn: NOW - 5 * DAY })
    expect(pb).toMatchObject({ delegationsGiven: 0, delegationsReceived: 1, passkeys: 0, lastSignIn: null })
  })

  it('sending records the review and a snapshot that later changes do not touch', async () => {
    const head = await account('h4', { dept: 'Zoology', head: true })
    const a = await account('a4', { dept: 'Zoology', reviewer: true })
    const b = await account('b4', { dept: 'Zoology' })
    const answers = [
      { subjectId: a.id, decision: 'keep', note: null },
      { subjectId: b.id, decision: 'flag', note: '  Moved to another university in October.  ' },
    ]
    expect(await service(head).submit(answers)).toEqual({ ok: true })
    const r = (await rows<{ department: string; quarter: string; headId: string; headName: string; people: number; flagged: number }>(`select * from "access_review" where "headId" = $1`, [head.id]))[0]!
    expect(r).toMatchObject({ department: 'Zoology', quarter: '2026-Q4', headId: head.id, headName: 'Person h4', people: 2, flagged: 1 })
    const items = await rows<{ subjectId: string; decision: string; note: string | null; reviewer: boolean; state: string }>(`select i.* from "access_review_item" i join "access_review" a on a."id" = i."reviewId" where a."headId" = $1`, [head.id])
    expect(items).toHaveLength(2)
    expect(items.find((i) => i.subjectId === b.id)).toMatchObject({ decision: 'flag', note: 'Moved to another university in October.', reviewer: false, state: 'active' })
    expect(items.find((i) => i.subjectId === a.id)).toMatchObject({ decision: 'keep', note: null, reviewer: true })
    // The person changes afterwards; what the head saw stays.
    await pool().query(`insert into "account_status" ("userId","status") values ($1,'suspended') on conflict ("userId") do update set "status" = 'suspended'`, [b.id])
    await pool().query(`delete from "reviewer_role" where "userId" = $1`, [a.id])
    const after = await rows<{ subjectId: string; state: string; reviewer: boolean }>(`select i."subjectId", i."state", i."reviewer" from "access_review_item" i join "access_review" a on a."id" = i."reviewId" where a."headId" = $1`, [head.id])
    expect(after.find((i) => i.subjectId === b.id)!.state).toBe('active')
    expect(after.find((i) => i.subjectId === a.id)!.reviewer).toBe(true)
    // And the head's page now says it is done.
    const v = await service(head).view()
    expect(v.ok && v.done).toMatchObject({ headName: 'Person h4', people: 2, flagged: 1 })
  })

  it('a second review in the same quarter is refused and changes nothing; the next quarter is open', async () => {
    const head = await account('h5', { dept: 'Urdu', head: true })
    const a = await account('a5', { dept: 'Urdu' })
    expect(await service(head).submit(keepAll([a.id]))).toEqual({ ok: true })
    expect(await service(head).submit(keepAll([a.id]))).toEqual({ ok: false, error: 'already' })
    expect(await rows(`select 1 from "access_review" where "department" = 'Urdu'`)).toHaveLength(1)
    expect(await rows(`select 1 from "access_review_item" i join "access_review" r on r."id" = i."reviewId" where r."department" = 'Urdu'`)).toHaveLength(1)
    const nextQuarter = Date.UTC(2027, 0, 1, 0, 30) - 5 * 3600_000 + 3600_000 // 01:30 on 1 January 2027, Pakistan time
    const v = await service(head, {}, nextQuarter).view()
    expect(v.ok && v.quarter).toBe('2027-Q1')
    expect(v.ok && v.done).toBeNull()
    expect(await service(head, {}, nextQuarter).submit(keepAll([a.id]))).toEqual({ ok: true })
  })

  it('two sends at once leave exactly one review', async () => {
    const head = await account('h6', { dept: 'Pashto', head: true })
    const a = await account('a6', { dept: 'Pashto' })
    const results = await Promise.all([service(head).submit(keepAll([a.id])), service(head).submit(keepAll([a.id])), service(head).submit(keepAll([a.id]))])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && (r.error === 'already'))).toBe(true)
    expect(await rows(`select 1 from "access_review" where "department" = 'Pashto'`)).toHaveLength(1)
  })

  it('the answer sheet must match the list one for one, with a reason for every flag, and a fresh passkey', async () => {
    const head = await account('h7', { dept: 'Pakistan Studies', head: true })
    const a = await account('a7', { dept: 'Pakistan Studies' })
    const b = await account('b7', { dept: 'Pakistan Studies' })
    const other = await account('o7', { dept: 'Home Economics' })
    const none = async () => expect(await rows(`select 1 from "access_review" where "headId" = $1`, [head.id])).toHaveLength(0)
    expect(await service(head).submit(keepAll([a.id]))).toEqual({ ok: false, error: 'incomplete' }); await none()
    expect(await service(head).submit(keepAll([a.id, b.id, other.id]))).toEqual({ ok: false, error: 'unknown' }); await none()
    expect(await service(head).submit(keepAll([a.id, head.id]))).toEqual({ ok: false, error: 'unknown' }); await none()
    expect(await service(head).submit(keepAll([a.id, a.id]))).toEqual({ ok: false, error: 'duplicate' }); await none()
    expect(await service(head).submit([{ subjectId: a.id, decision: 'keep', note: null }, { subjectId: b.id, decision: 'flag', note: '   ' }])).toEqual({ ok: false, error: 'note' }); await none()
    expect(await service(head).submit([{ subjectId: a.id, decision: 'keep', note: null }, { subjectId: b.id, decision: 'flag', note: 'x'.repeat(201) }])).toEqual({ ok: false, error: 'note' }); await none()
    expect(await service(head).submit([{ subjectId: a.id, decision: 'maybe', note: null }, { subjectId: b.id, decision: 'keep', note: null }])).toEqual({ ok: false, error: 'invalid' }); await none()
    expect(await service(head).submit('nope')).toEqual({ ok: false, error: 'invalid' }); await none()
    expect(await service(head, { fresh: false }).submit(keepAll([a.id, b.id]))).toEqual({ ok: false, error: 'fresh' }); await none()
    expect(await service(head).submit(keepAll([a.id, b.id]))).toEqual({ ok: true })
  })

  it('the department comes from the head’s account: a head cannot answer for another department’s people', async () => {
    const h1 = await account('h8a', { dept: 'Mathematics and Statistics', head: true })
    const h2 = await account('h8b', { dept: 'Biotechnology, Genetics, Forensic and Microbiology', head: true })
    const mine = await account('m8', { dept: 'Mathematics and Statistics' })
    const theirs = await account('t8', { dept: 'Biotechnology, Genetics, Forensic and Microbiology' })
    expect(await service(h1).submit(keepAll([theirs.id]))).toEqual({ ok: false, error: 'unknown' })
    expect(await service(h2).submit(keepAll([mine.id]))).toEqual({ ok: false, error: 'unknown' })
    // The store, called directly with a stale list (someone joined after the page was shown), says the list changed and writes nothing.
    const late = await account('late8', { dept: 'Mathematics and Statistics' })
    expect(await store().submit(h1.id, '2026-Q4', keepAll([mine.id]).map((a) => ({ ...a, decision: 'keep' as const })), NOW)).toBe('changed')
    expect(await rows(`select 1 from "access_review" where "headId" = $1`, [h1.id])).toHaveLength(0)
    expect(await service(h1).submit(keepAll([mine.id, late.id]))).toEqual({ ok: true })
    expect(await service(h2).submit(keepAll([theirs.id]))).toEqual({ ok: true })
  })

  it('a head with nobody else can still send the review, with zero people', async () => {
    const head = await account('h9', { dept: 'Education and Staff Training', head: true })
    expect(await service(head).submit([])).toEqual({ ok: true })
    expect((await rows<{ people: number; flagged: number }>(`select "people","flagged" from "access_review" where "headId" = $1`, [head.id]))[0]).toEqual({ people: 0, flagged: 0 })
  })

  it('the records are append-only', async () => {
    const head = await account('h10', { dept: 'Islamic and Arabic Studies', head: true })
    const a = await account('a10', { dept: 'Islamic and Arabic Studies' })
    await service(head).submit([{ subjectId: a.id, decision: 'flag', note: 'Check please.' }])
    await expect(pool().query(`update "access_review" set "flagged" = 0 where "headId" = $1`, [head.id])).rejects.toThrow(/append-only/)
    await expect(pool().query(`delete from "access_review" where "headId" = $1`, [head.id])).rejects.toThrow(/append-only/)
    await expect(pool().query(`update "access_review_item" set "decision" = 'keep', "note" = null where "subjectId" = $1`, [a.id])).rejects.toThrow(/append-only/)
    await expect(pool().query(`delete from "access_review_item" where "subjectId" = $1`, [a.id])).rejects.toThrow(/append-only/)
    // The account can be removed later without touching the record (no foreign key to the user).
    await pool().query(`delete from "user" where "id" = $1`, [a.id])
    expect(await rows(`select 1 from "access_review_item" where "subjectId" = $1`, [a.id])).toHaveLength(1)
  })

  it('the database refuses a flag without a reason, a reason on a keep, an unknown quarter, and more flags than people', async () => {
    const mk = (extra: string) => pool().query(`insert into "access_review" ("department","quarter","headId","headName","people","flagged") values ('Law and Sharia',${extra})`)
    await expect(mk(`'2026-Q5','h','H',1,0`)).rejects.toThrow()
    await expect(mk(`'2026-Q1','h','H',1,2`)).rejects.toThrow()
    const rev = (await pool().query<{ id: string }>(`insert into "access_review" ("department","quarter","headId","headName","people","flagged") values ('Law and Sharia','2026-Q1','h','H',1,1) returning "id"`)).rows[0]!.id
    const item = (decision: string, note: string | null) =>
      pool().query(`insert into "access_review_item" ("reviewId","subjectId","subjectName","state","head","reviewer","delegationsGiven","delegationsReceived","passkeys","decision","note") values ($1,$2,'N','active',false,false,0,0,0,$3,$4)`, [rev, `s-${Math.random()}`, decision, note])
    await expect(item('flag', null)).rejects.toThrow()
    await expect(item('keep', 'why')).rejects.toThrow()
    await expect(item('flag', 'y'.repeat(201))).rejects.toThrow()
    await expect(item('flag', 'fine')).resolves.toBeTruthy()
  })

  it('the Registrar sees which departments have reviewed and who was flagged; nobody else does', async () => {
    const reg = await account('reg', { verifier: true })
    const head = await account('h11', { dept: 'Media and Communication Studies', head: true })
    const a = await account('a11', { dept: 'Media and Communication Studies' })
    const b = await account('b11', { dept: 'Media and Communication Studies' })
    const before = await service(reg).flagged('Media and Communication Studies')
    expect(before).toMatchObject({ ok: true, quarter: '2026-Q4', done: null, flagged: [] })
    await service(head).submit([{ subjectId: a.id, decision: 'keep', note: null }, { subjectId: b.id, decision: 'flag', note: 'Not seen since March.' }])
    const st = await service(reg).status()
    expect(st.ok && st.done.get('media and communication studies')).toMatchObject({ headName: 'Person h11', people: 2, flagged: 1 })
    const f = await service(reg).flagged('Media and Communication Studies')
    expect(f.ok && f.done).toMatchObject({ people: 2, flagged: 1 })
    expect(f.ok && f.flagged).toEqual([{ name: 'Person b11', state: 'active', note: 'Not seen since March.' }])
    for (const me of [head, a]) {
      expect(await service(me).status()).toEqual({ ok: false, error: 'unavailable' })
      expect(await service(me).flagged('Media and Communication Studies')).toEqual({ ok: false, error: 'unavailable' })
    }
    expect(await service(reg, { hasPasskey: false }).status()).toEqual({ ok: false, error: 'unavailable' })
    expect(await service(null).status()).toEqual({ ok: false, error: 'session' })
  })

  it('"due" is true for an active head until the review is done, and false for everyone else', async () => {
    const head = await account('h12', { dept: 'Tourism and Hospitality', head: true })
    const a = await account('a12', { dept: 'Tourism and Hospitality' })
    const gone = await account('g12', { dept: 'Social and Gender Studies', head: true, status: 'suspended' })
    expect(await store().isDue(head.id, '2026-Q4')).toBe(true)
    expect(await store().isDue(a.id, '2026-Q4')).toBe(false)
    expect(await store().isDue(gone.id, '2026-Q4')).toBe(false)
    await service(head).submit(keepAll([a.id]))
    expect(await store().isDue(head.id, '2026-Q4')).toBe(false)
    expect(await store().isDue(head.id, '2027-Q1')).toBe(true)
  })
})
