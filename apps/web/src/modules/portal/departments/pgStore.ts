import type pg from 'pg'

import { isSubjectId } from '../review/rules'
import { HAS_ACTIVE_HEAD, STATE_OF } from './sql'
import type { DepartmentRef, DepartmentRow, DepartmentStore, Member, RoleInput, RoleOutcome } from './types'

const KEY = /^[a-z0-9-]{1,64}$/

const MEMBERS = `select u."id", u."name", u."email", ${STATE_OF('s."status"')} as state,
    exists (select 1 from "head_role" h where h."userId" = u."id") as head,
    exists (select 1 from "reviewer_role" r where r."userId" = u."id") as reviewer
  from "account_department" d
  join "user" u on u."id" = d."userId"
  left join "account_status" s on s."userId" = d."userId"
  where lower(d."department") = lower($1)
  order by u."name", u."id"`

export function createPgDepartmentStore(pool: pg.Pool): DepartmentStore {
  const people = async (name: string): Promise<Member[]> => (await pool.query<Member>(MEMBERS, [name])).rows
  return {
    async isVerifier(userId) {
      return (await pool.query(`select 1 from "verifier_role" where "userId" = $1`, [userId])).rowCount === 1
    },
    async isHead(userId) {
      return (await pool.query(`select 1 from "head_role" h join "account_department" d on d."userId" = h."userId" where h."userId" = $1`, [userId])).rowCount === 1
    },

    async overview() {
      const { rows } = await pool.query<DepartmentRef & { reviewers: string; active: string; waiting: string; heads: { id: string; name: string; email: string }[] }>(
        `select d."key", d."name", d."sample",
           (select count(*) from "reviewer_role" r join "account_department" rd on rd."userId" = r."userId" where lower(rd."department") = lower(d."name")) as reviewers,
           (select count(*) from "account_department" a left join "account_status" s on s."userId" = a."userId"
              where lower(a."department") = lower(d."name") and coalesce(s."status", 'active') = 'active') as active,
           (select count(*) from "account_department" a join "account_status" s on s."userId" = a."userId"
              where lower(a."department") = lower(d."name") and s."status" = 'pending-activation') as waiting,
           coalesce((select json_agg(json_build_object('id', u."id", 'name', u."name", 'email', u."email") order by u."name")
              from "head_role" h join "account_department" hd on hd."userId" = h."userId" join "user" u on u."id" = h."userId"
              left join "account_status" hs on hs."userId" = h."userId"
              where lower(hd."department") = lower(d."name") and coalesce(hs."status", 'active') = 'active'), '[]'::json) as heads
         from "department" d order by d."position"`,
      )
      const unlisted = await pool.query<{ n: string }>(`select count(*) as n from "account_department" a where not exists (select 1 from "department" d where lower(d."name") = lower(a."department")) and not exists (select 1 from "verifier_role" v where v."userId" = a."userId")`)
      return {
        departments: rows.map<DepartmentRow>((r) => ({ key: r.key, name: r.name, sample: r.sample, heads: r.heads, reviewers: Number(r.reviewers), active: Number(r.active), waiting: Number(r.waiting) })),
        unlisted: Number(unlisted.rows[0]?.n ?? 0),
      }
    },

    async members(key) {
      if (!KEY.test(key)) return null
      const dep = (await pool.query<DepartmentRef>(`select "key", "name", "sample" from "department" where "key" = $1`, [key])).rows[0]
      return dep ? { department: dep, people: await people(dep.name) } : null
    },

    async membersOfHead(headId) {
      const mine = (await pool.query<{ department: string }>(`select d."department" from "head_role" h join "account_department" d on d."userId" = h."userId" where h."userId" = $1`, [headId])).rows[0]
      if (!mine) return null
      const dep = (await pool.query<DepartmentRef>(`select "key", "name", "sample" from "department" where lower("name") = lower($1)`, [mine.department])).rows[0] ?? null
      return { department: dep, name: dep?.name ?? mine.department, people: await people(mine.department) }
    },

    async resolve(name) {
      const dep = (await pool.query<{ name: string; key: string }>(`select "name", "key" from "department" where lower("name") = lower($1)`, [name.trim()])).rows[0]
      if (!dep) return null
      const head = await pool.query(`select ${HAS_ACTIVE_HEAD('$1')} as has`, [dep.name])
      return { name: dep.name, key: dep.key, hasHead: head.rows[0]?.has === true }
    },

    async options() {
      const { rows } = await pool.query<{ name: string; sample: boolean; has: boolean }>(`select d."name", d."sample", ${HAS_ACTIVE_HEAD('d."name"')} as has from "department" d order by d."position"`)
      return rows.map((r) => ({ name: r.name, sample: r.sample, hasHead: r.has }))
    },

    async setRole(actorId, input: RoleInput, now): Promise<RoleOutcome> {
      if (!isSubjectId(input.subjectId) || (input.role !== 'head' && input.role !== 'reviewer')) return 'forbidden'
      const table = input.role === 'head' ? 'head_role' : 'reviewer_role'
      const client = await pool.connect()
      try {
        await client.query('begin')
        const auth = await client.query(`select 1 from "verifier_role" v where v."userId" = $1 and v."userId" <> $2 for share`, [actorId, input.subjectId])
        if (auth.rowCount !== 1) {
          await client.query('rollback')
          return 'forbidden'
        }
        const subject = await client.query<{ department: string; status: string | null; listed: string | null }>(
          `select d."department", s."status", (select l."name" from "department" l where lower(l."name") = lower(d."department")) as listed
             from "account_department" d left join "account_status" s on s."userId" = d."userId"
            where d."userId" = $1 for update of d`,
          [input.subjectId],
        )
        const row = subject.rows[0]
        if (!row || !row.listed) {
          await client.query('rollback')
          return row ? 'no-department' : 'forbidden'
        }
        // A role is for an active account. Removing one is always allowed, so a leaver's or suspended person's role can be taken away.
        if (input.grant && (row.status ?? 'active') !== 'active') {
          await client.query('rollback')
          return 'not-active'
        }
        const changed = input.grant
          ? await client.query(`insert into "${table}" ("userId") values ($1) on conflict do nothing`, [input.subjectId])
          : await client.query(`delete from "${table}" where "userId" = $1`, [input.subjectId])
        if (changed.rowCount !== 1) {
          await client.query('rollback')
          return 'unchanged'
        }
        await client.query(`insert into "role_change" ("subjectId","actorId","role","action","department","at") values ($1,$2,$3,$4,$5,$6)`, [input.subjectId, actorId, input.role, input.grant ? 'granted' : 'removed', row.listed, new Date(now)])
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
