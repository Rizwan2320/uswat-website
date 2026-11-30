/**
 * PostgreSQL adapter for activation. Authorisation is decided in the same transaction as the write: the head role (locked),
 * the same department (case ignored), not oneself, still pending, and a second factor already enrolled.
 * Fallback (FP-24): where the person's department has no active head, the Registrar's office may confirm instead. A department with an
 * active head is never open to the Registrar.
 */
import type pg from 'pg'

import { HAS_ACTIVE_HEAD } from '../departments/sql'
import { isSubjectId } from '../review/rules'
import type { ActivationInput, ActivationOutcome, ActivationStore, PendingItem } from './types'

const ENROLLED = `(exists (select 1 from "passkey" k where k."userId" = s."userId") or exists (select 1 from "twoFactor" t where t."userId" = s."userId" and t."verified" is true))`

/** Whether $1 is a head of the department in `sd."department"`. */
const BY_HEAD = `exists (select 1 from "head_role" h join "account_department" hd on hd."userId" = h."userId" where h."userId" = $1 and lower(hd."department") = lower(sd."department"))`
/** Whether $1 is the Registrar's office and that department has no active head. */
const BY_FALLBACK = `(exists (select 1 from "verifier_role" v where v."userId" = $1) and not ${HAS_ACTIVE_HEAD('sd."department"')})`

export function createPgActivationStore(pool: pg.Pool): ActivationStore {
  return {
    async isHead(userId) {
      const { rows } = await pool.query(`select 1 from "head_role" h join "account_department" d on d."userId" = h."userId" where h."userId" = $1`, [userId])
      return rows.length === 1
    },

    async canConfirm(userId) {
      const { rows } = await pool.query(
        `select 1 where exists (select 1 from "head_role" h join "account_department" d on d."userId" = h."userId" where h."userId" = $1)
                     or exists (select 1 from "verifier_role" v where v."userId" = $1)`,
        [userId],
      )
      return rows.length === 1
    },

    async listPending(actorId) {
      const { rows } = await pool.query<{ id: string; name: string; email: string; createdAt: Date; recordRef: string | null; department: string; byHead: boolean }>(
        `select s."userId" as id, u."name", u."email", s."createdAt", s."recordRef", sd."department", ${BY_HEAD} as "byHead"
         from "account_department" sd
         join "account_status" s on s."userId" = sd."userId"
         join "user" u on u."id" = s."userId"
         where s."status" = 'pending-activation' and s."userId" <> $1 and ${ENROLLED} and (${BY_HEAD} or ${BY_FALLBACK})
         order by s."createdAt", s."userId" limit 200`,
        [actorId],
      )
      return rows.map<PendingItem>((r) => ({ subjectId: r.id, name: r.name, email: r.email, claimedAt: r.createdAt.getTime(), recordRef: r.recordRef, department: r.department, fallback: !r.byHead }))
    },

    async decide(headId, input: ActivationInput, now): Promise<ActivationOutcome> {
      if (!isSubjectId(input.subjectId)) return 'forbidden'
      const client = await pool.connect()
      try {
        await client.query('begin')
        const auth = await client.query<{ byHead: boolean; byFallback: boolean }>(
          `select ${BY_HEAD} as "byHead", ${BY_FALLBACK} as "byFallback" from "account_department" sd where sd."userId" = $2 and sd."userId" <> $1`,
          [headId, input.subjectId],
        )
        const a = auth.rows[0]
        if (!a || (!a.byHead && !a.byFallback)) {
          await client.query('rollback')
          return 'forbidden'
        }
        // Hold the role row while deciding, so it cannot be taken away in between.
        await client.query(a.byHead ? `select 1 from "head_role" where "userId" = $1 for share` : `select 1 from "verifier_role" where "userId" = $1 for share`, [headId])
        const fallback = !a.byHead
        const row = await client.query(`select 1 from "account_status" s where s."userId" = $1 and s."status" = 'pending-activation' and ${ENROLLED} for update of s`, [input.subjectId])
        if (row.rowCount !== 1) {
          await client.query('rollback')
          return 'stale'
        }
        const at = new Date(now)
        if (input.decision === 'activated') {
          await client.query(`update "account_status" set "status" = 'active', "activatedBy" = $2, "activatedAt" = $3 where "userId" = $1`, [input.subjectId, headId, at])
        } else {
          await client.query(`update "account_status" set "status" = 'suspended' where "userId" = $1`, [input.subjectId])
          await client.query(`delete from "session" where "userId" = $1`, [input.subjectId])
          await client.query(`update "delegation" set "revokedAt" = $2 where ("grantorId" = $1 or "delegateId" = $1) and "revokedAt" is null`, [input.subjectId, at])
        }
        await client.query(`insert into "account_review" ("userId","reviewerId","decision","at","fallback") values ($1,$2,$3,$4,$5)`, [input.subjectId, headId, input.decision, at, fallback])
        if (input.decision === 'activated') await client.query(`select identity.enqueue_notification($1, 'account-confirmed', 1, null, $2)`, [input.subjectId, at])
        await client.query('commit')
        return 'ok'
      } catch (e) {
        await client.query('rollback').catch(() => {})
        throw e
      } finally {
        client.release()
      }
    },
  }
}
