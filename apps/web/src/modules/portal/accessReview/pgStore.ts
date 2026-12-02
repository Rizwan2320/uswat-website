import type pg from 'pg'

import { STATE_OF } from '../departments/sql'
import type { AccessReviewStore, Answer, DoneSummary, FlaggedPerson, PersonState, ReviewPerson, SubmitOutcome } from './types'

const SIGN_IN = `('sign-in-password','sign-in-passkey','sign-in-authenticator','sign-in-recovery')`

/** The department of an active head, as the listed name; null if the account is not an active head of a listed department. */
const HEAD_DEPARTMENT = `select l."name", l."sample"
  from "head_role" h
  join "account_department" d on d."userId" = h."userId"
  left join "account_status" s on s."userId" = h."userId"
  join "department" l on lower(l."name") = lower(d."department")
 where h."userId" = $1 and coalesce(s."status", 'active') = 'active'`

/** Everyone in the department except the head and anyone who has left. Delegations count only while open and not expired. */
const PEOPLE = `select u."id", u."name", ${STATE_OF('s."status"')} as state,
    exists (select 1 from "head_role" h where h."userId" = u."id") as head,
    exists (select 1 from "reviewer_role" r where r."userId" = u."id") as reviewer,
    (select count(*) from "delegation" x where x."grantorId" = u."id" and x."revokedAt" is null and x."expiresAt" > $3::timestamptz) as given,
    (select count(*) from "delegation" x where x."delegateId" = u."id" and x."revokedAt" is null and x."expiresAt" > $3::timestamptz) as received,
    (select count(*) from "passkey" p where p."userId" = u."id") as passkeys,
    (select max(e."at") from "security_event" e where e."userId" = u."id" and e."outcome" = 'success' and e."type" in ${SIGN_IN}) as last
  from "account_department" d
  join "user" u on u."id" = d."userId"
  left join "account_status" s on s."userId" = d."userId"
 where lower(d."department") = lower($1) and u."id" <> $2 and coalesce(s."status", 'active') <> 'left'
 order by u."name", u."id"`

type PersonRow = { id: string; name: string; state: PersonState; head: boolean; reviewer: boolean; given: string; received: string; passkeys: string; last: Date | null }
const toPerson = (r: PersonRow): ReviewPerson => ({
  id: r.id, name: r.name, state: r.state, head: r.head, reviewer: r.reviewer,
  delegationsGiven: Number(r.given), delegationsReceived: Number(r.received), passkeys: Number(r.passkeys),
  lastSignIn: r.last ? r.last.getTime() : null,
})
const toDone = (r: { at: Date; headName: string; people: number; flagged: number }): DoneSummary => ({ at: r.at.getTime(), headName: r.headName, people: r.people, flagged: r.flagged })

export function createPgAccessReviewStore(pool: pg.Pool): AccessReviewStore {
  return {
    async isVerifier(userId) {
      return (await pool.query(`select 1 from "verifier_role" where "userId" = $1`, [userId])).rowCount === 1
    },

    async forHead(headId, quarter, now) {
      const dep = (await pool.query<{ name: string; sample: boolean }>(HEAD_DEPARTMENT, [headId])).rows[0]
      if (!dep) return null
      const people = (await pool.query<PersonRow>(PEOPLE, [dep.name, headId, new Date(now)])).rows.map(toPerson)
      const done = (await pool.query<{ at: Date; headName: string; people: number; flagged: number }>(
        `select "completedAt" as at, "headName", "people", "flagged" from "access_review" where "department" = $1 and "quarter" = $2`, [dep.name, quarter],
      )).rows[0]
      return { department: dep.name, sample: dep.sample, people, done: done ? toDone(done) : null }
    },

    async isDue(userId, quarter) {
      const { rows } = await pool.query<{ due: boolean }>(
        `select not exists (select 1 from "access_review" a where a."department" = x."name" and a."quarter" = $2) as due from (${HEAD_DEPARTMENT}) x`, [userId, quarter],
      )
      return rows[0]?.due === true
    },

    async submit(headId, quarter, answers: Answer[], now): Promise<SubmitOutcome> {
      const client = await pool.connect()
      try {
        await client.query('begin')
        // The department comes from the head's own account. Nothing from the request says which department.
        const dep = (await client.query<{ name: string }>(`${HEAD_DEPARTMENT} for share of h`, [headId])).rows[0]
        const head = (await client.query<{ name: string }>(`select "name" from "user" where "id" = $1`, [headId])).rows[0]
        if (!dep || !head) {
          await client.query('rollback')
          return 'forbidden'
        }
        const people = (await client.query<PersonRow>(PEOPLE, [dep.name, headId, new Date(now)])).rows.map(toPerson)
        const ids = new Set(people.map((p) => p.id))
        if (answers.length !== ids.size || answers.some((a) => !ids.has(a.subjectId))) {
          await client.query('rollback')
          return 'changed'
        }
        const flagged = answers.filter((a) => a.decision === 'flag').length
        const made = await client.query<{ id: string }>(
          `insert into "access_review" ("department","quarter","headId","headName","people","flagged","completedAt") values ($1,$2,$3,$4,$5,$6,$7)
           on conflict ("department","quarter") do nothing returning "id"`,
          [dep.name, quarter, headId, head.name, people.length, flagged, new Date(now)],
        )
        const reviewId = made.rows[0]?.id
        if (!reviewId) {
          await client.query('rollback')
          return 'already'
        }
        const answerOf = new Map(answers.map((a) => [a.subjectId, a]))
        for (const p of people) {
          const a = answerOf.get(p.id)!
          await client.query(
            `insert into "access_review_item" ("reviewId","subjectId","subjectName","state","head","reviewer","delegationsGiven","delegationsReceived","passkeys","lastSignIn","decision","note")
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
            [reviewId, p.id, p.name, p.state, p.head, p.reviewer, p.delegationsGiven, p.delegationsReceived, p.passkeys, p.lastSignIn === null ? null : new Date(p.lastSignIn), a.decision, a.note],
          )
        }
        await client.query('commit')
        return 'ok'
      } catch (e) {
        await client.query('rollback').catch(() => {})
        throw e
      } finally {
        client.release()
      }
    },

    async doneByDepartment(quarter) {
      const { rows } = await pool.query<{ department: string; at: Date; headName: string; people: number; flagged: number }>(
        `select "department", "completedAt" as at, "headName", "people", "flagged" from "access_review" where "quarter" = $1`, [quarter],
      )
      return new Map(rows.map((r) => [r.department.toLowerCase(), toDone(r)]))
    },

    async flagged(departmentName, quarter): Promise<FlaggedPerson[]> {
      const { rows } = await pool.query<{ name: string; state: PersonState; note: string }>(
        `select i."subjectName" as name, i."state", i."note" from "access_review_item" i join "access_review" a on a."id" = i."reviewId"
          where lower(a."department") = lower($1) and a."quarter" = $2 and i."decision" = 'flag' order by i."subjectName", i."id"`, [departmentName, quarter],
      )
      return rows
    },
  }
}
