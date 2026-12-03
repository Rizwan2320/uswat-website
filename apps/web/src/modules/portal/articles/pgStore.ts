/**
 * The PostgreSQL adapter for faculty articles (FP-27, ADR-0032). Authorisation is decided here, inside the same transaction as the write,
 * not only by the page: the author owns the article and may still write; the decider holds the role (or is the Registrar where the
 * department has no active reviewer), is not the author, and saw the revision they decide.
 */
import type pg from 'pg'

import { countWords, parseMarkup, readingMinutes, validateBlocks } from './markup'
import { isArticleId, makeSlug } from './rules'
import type { ArticleFields, ArticleHistory, ArticleRow, ArticleTopic, ArticleStore, Baseline, DecideInput, DecideOutcome, Decision, Eligibility, QueueItem, ReviewComment, SaveOutcome, SyncSource } from './types'

const QUEUE_LIMIT = 200
const HISTORY_LIMIT = 50

/** Comments as stored: a JSON array of `{block, text}`. Anything else (it cannot happen, the database checks it) reads as none. */
function readComments(raw: unknown): ReviewComment[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((c) => (typeof c === 'object' && c !== null && Number.isInteger((c as ReviewComment).block) && typeof (c as ReviewComment).text === 'string' ? [{ block: (c as ReviewComment).block, text: (c as ReviewComment).text }] : []))
}

/** "No row = active", as everywhere else. */
const ACTIVE = (userId: string) => `coalesce((select s."status" from "account_status" s where s."userId" = ${userId}), 'active') = 'active'`

/** An active reviewer other than the author in the author's department (matched ignoring capitals). */
const HAS_REVIEWER = (authorId: string, dept: string) => `exists (
  select 1 from "reviewer_role" r
  join "account_department" rd on rd."userId" = r."userId" and lower(rd."department") = lower(${dept})
  where r."userId" <> ${authorId} and ${ACTIVE('r."userId"')})`

type RowDb = {
  id: string; status: 'draft' | 'submitted'; rev: number; title: string; summary: string; body: string; language: 'en' | 'ur'; topic: ArticleTopic | null; keywords: string[]; reviewNote: string | null; updatedAt: Date
  slug: string | null; approvedAt: Date | null; unpublishedAt: Date | null; syncAction: string | null; syncDone: Date | null; syncError: string | null
}

const toRow = (r: RowDb): ArticleRow => ({
  id: r.id, status: r.status, rev: r.rev, title: r.title, summary: r.summary, body: r.body, language: r.language, topic: r.topic, keywords: r.keywords, reviewNote: r.reviewNote, updatedAt: r.updatedAt.getTime(),
  published: r.slug && r.approvedAt
    ? { slug: r.slug, approvedAt: r.approvedAt.getTime(), unpublishedAt: r.unpublishedAt?.getTime() ?? null, sync: r.syncAction === null ? 'off' : r.syncDone ? 'sent' : r.syncError ? 'failed' : 'waiting' }
    : null,
})

const SELECT_MINE = `select a."id", a."status", a."rev", a."title", a."summary", a."body", a."language", a."topic", a."keywords", a."reviewNote", a."updatedAt",
    p."slug", p."approvedAt", p."unpublishedAt", s."action" as "syncAction", s."doneAt" as "syncDone", s."lastError" as "syncError"
  from "article" a left join "article_published" p on p."articleId" = a."id" left join "article_sync" s on s."articleId" = a."id"`

export function createPgArticleStore(pool: pg.Pool): ArticleStore {
  const transaction = async <T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> => {
    const client = await pool.connect()
    try {
      await client.query('begin')
      const out = await fn(client)
      await client.query('commit')
      return out
    } catch (e) {
      await client.query('rollback').catch(() => {})
      throw e
    } finally {
      client.release()
    }
  }

  async function eligibilityOn(q: Pick<pg.Pool, 'query'>, userId: string): Promise<Eligibility> {
    const { rows } = await q.query<{ active: boolean; department: string | null; recordRef: string | null }>(
      `select ${ACTIVE('u."id"')} as active, d."department", (select s."recordRef" from "account_status" s where s."userId" = u."id") as "recordRef"
         from "user" u left join "account_department" d on d."userId" = u."id" where u."id" = $1`,
      [userId],
    )
    const r = rows[0]
    if (!r || !r.active) return { ok: false, reason: 'inactive' }
    if (!r.department) return { ok: false, reason: 'no-department' }
    if (!r.recordRef) return { ok: false, reason: 'not-linked' }
    return { ok: true, department: r.department }
  }

  return {
    eligibility: (userId) => eligibilityOn(pool, userId),

    async list(authorId) {
      const { rows } = await pool.query<RowDb>(`${SELECT_MINE} where a."authorId" = $1 order by a."updatedAt" desc, a."id" limit 200`, [authorId])
      return rows.map(toRow)
    },

    async get(authorId, id) {
      if (!isArticleId(id)) return null
      const { rows } = await pool.query<RowDb>(`${SELECT_MINE} where a."authorId" = $1 and a."id" = $2`, [authorId, id])
      return rows[0] ? toRow(rows[0]) : null
    },

    async history(authorId, id): Promise<ArticleHistory | null> {
      if (!isArticleId(id)) return null
      // Ownership first, in the same statement path: another person's article answers null, so nothing is revealed.
      if ((await pool.query(`select 1 from "article" where "id"=$1 and "authorId"=$2`, [id, authorId])).rowCount !== 1) return null
      const v = await pool.query<{ rev: number; at: Date; title: string; summary: string; body: string; topic: ArticleTopic | null }>(
        `select "rev","at","title","summary","body","topic" from "article_version" where "articleId"=$1 order by "rev" desc limit ${HISTORY_LIMIT}`,
        [id],
      )
      const r = await pool.query<{ rev: number; decision: Decision; note: string | null; comments: unknown; at: Date; fallback: boolean }>(
        `select "rev","decision","note","comments","at","fallback" from "article_review" where "articleId"=$1 order by "at" desc, "id" desc limit ${HISTORY_LIMIT}`,
        [id],
      )
      return {
        versions: v.rows.map((x) => ({ rev: x.rev, at: x.at.getTime(), title: x.title, summary: x.summary, body: x.body, topic: x.topic })),
        reviews: r.rows.map((x) => ({ rev: x.rev, decision: x.decision, note: x.note, comments: readComments(x.comments), at: x.at.getTime(), fallback: x.fallback })),
      }
    },

    async save(authorId, id, rev, f: ArticleFields, now): Promise<SaveOutcome> {
      const e = await eligibilityOn(pool, authorId)
      if (!e.ok) return { ok: false, reason: 'ineligible', why: e.reason }
      const at = new Date(now)
      if (id === null) {
        const { rows } = await pool.query<{ id: string; rev: number }>(
          `insert into "article" ("authorId","title","summary","body","language","keywords","createdAt","updatedAt","topic") values ($1,$2,$3,$4,$5,$6,$7,$7,$8) returning "id","rev"`,
          [authorId, f.title, f.summary, f.body, f.language, f.keywords, at, f.topic],
        )
        return { ok: true, id: rows[0]!.id, rev: rows[0]!.rev }
      }
      const upd = await pool.query<{ rev: number }>(
        `update "article" set "title"=$4,"summary"=$5,"body"=$6,"language"=$7,"keywords"=$8,"rev"="rev"+1,"updatedAt"=$9,"topic"=$10
          where "id"=$1 and "authorId"=$2 and "status"='draft' and "rev"=$3 returning "rev"`,
        [id, authorId, rev, f.title, f.summary, f.body, f.language, f.keywords, at, f.topic],
      )
      if (upd.rows[0]) return { ok: true, id, rev: upd.rows[0].rev }
      const cur = await pool.query<{ status: string; rev: number }>(`select "status","rev" from "article" where "id"=$1 and "authorId"=$2`, [id, authorId])
      if (!cur.rows[0]) return { ok: false, reason: 'unavailable' }
      return { ok: false, reason: cur.rows[0].status === 'submitted' ? 'locked' : 'stale' }
    },

    async submit(authorId, id, rev, now) {
      return transaction(async (c) => {
        const e = await eligibilityOn(c, authorId)
        if (!e.ok) return 'unavailable'
        const upd = await c.query<{ title: string; summary: string; body: string; language: 'en' | 'ur'; topic: ArticleTopic | null; keywords: string[] }>(
          `update "article" set "status"='submitted',"updatedAt"=$4,"reviewNote"=null where "id"=$1 and "authorId"=$2 and "status"='draft' and "rev"=$3 returning "title","summary","body","language","topic","keywords"`,
          [id, authorId, rev, new Date(now)],
        )
        if (!upd.rows[0]) {
          const cur = await c.query<{ status: string }>(`select "status" from "article" where "id"=$1 and "authorId"=$2`, [id, authorId])
          return !cur.rows[0] ? 'unavailable' : cur.rows[0].status === 'submitted' ? 'locked' : 'stale'
        }
        // Keep what was sent, as it was sent (never changed afterwards).
        const v = upd.rows[0]
        await c.query(`insert into "article_version" ("articleId","rev","title","summary","body","language","topic","keywords","at") values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [id, rev, v.title, v.summary, v.body, v.language, v.topic, v.keywords, new Date(now)])
        // Tell the people who can decide: the department's reviewers, or the Registrar's office where there are none. One line each, queued in this transaction.
        const reviewers = await c.query<{ id: string }>(
          `select r."userId" as id from "reviewer_role" r join "account_department" rd on rd."userId" = r."userId" and lower(rd."department") = lower($2)
            where r."userId" <> $1 and ${ACTIVE('r."userId"')}`,
          [authorId, e.department],
        )
        const who = reviewers.rows.length > 0 ? reviewers.rows : (await c.query<{ id: string }>(`select v."userId" as id from "verifier_role" v where v."userId" <> $1 and ${ACTIVE('v."userId"')}`, [authorId])).rows
        for (const w of who) await c.query(`select identity.enqueue_notification($1, 'article-waiting', 1, null, $2)`, [w.id, new Date(now)])
        return 'ok'
      })
    },

    async withdraw(authorId, id, now) {
      const r = await pool.query(`update "article" set "status"='draft',"rev"="rev"+1,"updatedAt"=$3 where "id"=$1 and "authorId"=$2 and "status"='submitted'`, [id, authorId, new Date(now)])
      if (r.rowCount === 1) return 'ok'
      const cur = await pool.query(`select 1 from "article" where "id"=$1 and "authorId"=$2`, [id, authorId])
      return cur.rowCount === 1 ? 'locked' : 'unavailable'
    },

    async remove(authorId, id) {
      if (!isArticleId(id)) return 'unavailable'
      return transaction(async (c) => {
        const a = await c.query(`select 1 from "article" where "id"=$1 and "authorId"=$2 for update`, [id, authorId])
        if (a.rowCount !== 1) return 'unavailable'
        // Anything that has ever been on the site stays, so a waiting "unpublish" message can never be lost with the row.
        const p = await c.query(`select 1 from "article_published" where "articleId"=$1`, [id])
        if (p.rowCount === 1) return 'published'
        await c.query(`delete from "article" where "id"=$1`, [id])
        return 'ok'
      })
    },

    async unpublish(authorId, id, now) {
      if (!isArticleId(id)) return 'unavailable'
      return transaction(async (c) => {
        const a = await c.query(`select 1 from "article" where "id"=$1 and "authorId"=$2 for update`, [id, authorId])
        if (a.rowCount !== 1) return 'unavailable'
        const at = new Date(now)
        const u = await c.query(`update "article_published" set "unpublishedAt"=$2 where "articleId"=$1 and "unpublishedAt" is null`, [id, at])
        if (u.rowCount !== 1) return 'unavailable'
        await c.query(
          `insert into "article_sync" ("articleId","action","queuedAt") values ($1,'unpublish',$2)
           on conflict ("articleId") do update set "action"='unpublish',"queuedAt"=excluded."queuedAt","doneAt"=null,"lastError"=null,"lastAttemptAt"=null`,
          [id, at],
        )
        return 'ok'
      })
    },

    async deciderKind(userId) {
      const r = await pool.query<{ reviewer: boolean; registrar: boolean }>(
        `select (exists (select 1 from "reviewer_role" r join "account_department" d on d."userId" = r."userId" where r."userId" = $1) and ${ACTIVE('$1')}) as reviewer,
                (exists (select 1 from "verifier_role" v where v."userId" = $1) and ${ACTIVE('$1')}) as registrar`,
        [userId],
      )
      const x = r.rows[0]
      return x?.reviewer ? 'reviewer' : x?.registrar ? 'registrar' : null
    },

    async queue(userId) {
      const { rows } = await pool.query<{ id: string; title: string; name: string; department: string; language: 'en' | 'ur'; rev: number; updatedAt: Date; fallback: boolean; republication: boolean }>(
        `${VISIBLE_SELECT} ${VISIBLE_WHERE} order by a."updatedAt", a."id" limit ${QUEUE_LIMIT}`,
        [userId],
      )
      return rows.map(toItem)
    },

    async load(userId, id) {
      if (!isArticleId(id)) return null
      const { rows } = await pool.query<{ id: string; title: string; name: string; department: string; language: 'en' | 'ur'; rev: number; updatedAt: Date; fallback: boolean; republication: boolean; summary: string; body: string; topic: ArticleTopic | null; keywords: string[] }>(
        `${VISIBLE_SELECT.replace('select a."id"', 'select a."summary", a."body", a."topic", a."keywords", a."id"')} ${VISIBLE_WHERE} and a."id" = $2`,
        [userId, id],
      )
      const r = rows[0]
      if (!r) return null
      // For "what changed": the public copy if there is one, and the version sent before this one if there is one; only both when they differ.
      const pub = await pool.query<{ approvedAt: Date; title: string; summary: string; body: string; topic: ArticleTopic | null }>(
        `select "approvedAt","title","summary","body","topic" from "article_published" where "articleId"=$1`,
        [id],
      )
      const prev = await pool.query<{ at: Date; title: string; summary: string; body: string; topic: ArticleTopic | null }>(
        `select "at","title","summary","body","topic" from "article_version" where "articleId"=$1 and "rev" < $2 order by "rev" desc limit 1`,
        [id, r.rev],
      )
      const baselines: Baseline[] = []
      const p = pub.rows[0]
      if (p) baselines.push({ kind: 'published', at: p.approvedAt.getTime(), title: p.title, summary: p.summary, body: p.body, topic: p.topic })
      const q = prev.rows[0]
      if (q && !(p && p.title === q.title && p.summary === q.summary && p.body === q.body && p.topic === q.topic)) {
        baselines.push({ kind: 'previous', at: q.at.getTime(), title: q.title, summary: q.summary, body: q.body, topic: q.topic })
      }
      return { ...toItem(r), summary: r.summary, body: r.body, topic: r.topic, keywords: r.keywords, baselines }
    },

    async decide(userId, input: DecideInput, now): Promise<DecideOutcome> {
      return transaction(async (c) => {
        // Lock the article first; only the submitted revision the decider saw can be decided, and only once.
        const art = await c.query<{ authorId: string; title: string; summary: string; body: string; language: 'en' | 'ur'; topic: ArticleTopic | null; keywords: string[] }>(
          `select "authorId","title","summary","body","language","topic","keywords" from "article" where "id"=$1 and "status"='submitted' and "rev"=$2 for update`,
          [input.articleId, input.rev],
        )
        const a = art.rows[0]
        if (!a) {
          const exists = await c.query(`select 1 from "article" where "id"=$1`, [input.articleId])
          return exists.rowCount === 1 && (await canSee(c, userId, a ?? null, input.articleId)) ? 'stale' : 'forbidden'
        }
        const kind = await decideKindFor(c, userId, a.authorId)
        if (!kind) return 'forbidden'
        // Every comment must point at a block that exists in the text being decided (the same tree the reviewer read).
        if (input.comments.length > 0 && input.comments.some((k) => k.block >= parseMarkup(a.body).length)) return 'invalid'
        const at = new Date(now)
        const dept = (await c.query<{ department: string }>(`select "department" from "account_department" where "userId"=$1`, [a.authorId])).rows[0]?.department ?? ''
        if (input.decision === 'approved') {
          const have = (await c.query<{ slug: string }>(`select "slug" from "article_published" where "articleId"=$1 for update`, [input.articleId])).rows[0]
          const slug = have?.slug ?? makeSlug(a.title, input.articleId)
          // The tree is frozen here: what the reviewer read is what becomes public, whatever the parser does later.
          const blocks = parseMarkup(a.body)
          const minutes = readingMinutes(countWords(blocks))
          await c.query(
            `insert into "article_published" ("articleId","slug","title","summary","body","language","keywords","department","rev","approvedAt","reviewerId","unpublishedAt","topic","blocks","readingMinutes")
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,null,$12,$13::jsonb,$14)
             on conflict ("articleId") do update set "title"=excluded."title","summary"=excluded."summary","body"=excluded."body","language"=excluded."language","keywords"=excluded."keywords",
               "department"=excluded."department","rev"=excluded."rev","approvedAt"=excluded."approvedAt","reviewerId"=excluded."reviewerId","unpublishedAt"=null,
               "topic"=excluded."topic","blocks"=excluded."blocks","readingMinutes"=excluded."readingMinutes"`,
            [input.articleId, slug, a.title, a.summary, a.body, a.language, a.keywords, dept, input.rev, at, userId, a.topic, JSON.stringify(blocks), minutes],
          )
          await c.query(
            `insert into "article_sync" ("articleId","action","queuedAt") values ($1,'publish',$2)
             on conflict ("articleId") do update set "action"='publish',"queuedAt"=excluded."queuedAt","doneAt"=null,"lastError"=null,"lastAttemptAt"=null`,
            [input.articleId, at],
          )
        }
        await c.query(`update "article" set "status"='draft',"rev"="rev"+1,"updatedAt"=$2,"reviewNote"=$3 where "id"=$1`, [input.articleId, at, input.decision === 'changes-requested' ? input.note : null])
        await c.query(`insert into "article_review" ("articleId","rev","reviewerId","decision","note","fallback","at","comments") values ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`, [input.articleId, input.rev, userId, input.decision, input.decision === 'changes-requested' ? input.note : null, kind === 'registrar', at, JSON.stringify(input.decision === 'changes-requested' ? input.comments : [])])
        await c.query(`select identity.enqueue_notification($1, $2, 1, $3, $4)`, [a.authorId, input.decision === 'approved' ? 'article-approved' : 'article-returned', input.articleId, at])
        return 'ok'
      })
    },

    async pendingSync(articleId) {
      if (!isArticleId(articleId)) return null
      const { rows } = await pool.query<{ action: 'publish' | 'unpublish'; slug: string; title: string; summary: string; body: string; language: 'en' | 'ur'; topic: ArticleTopic | null; keywords: string[]; department: string; approvedAt: Date; blocks: unknown; readingMinutes: number | null; recordRef: string | null }>(
        `select s."action", p."slug", p."title", p."summary", p."body", p."language", p."topic", p."blocks", p."readingMinutes", p."keywords", p."department", p."approvedAt",
                (select st."recordRef" from "account_status" st where st."userId" = a."authorId") as "recordRef"
           from "article_sync" s join "article" a on a."id" = s."articleId" join "article_published" p on p."articleId" = s."articleId"
          where s."articleId" = $1 and s."doneAt" is null`,
        [articleId],
      )
      const r = rows[0]
      if (!r || !r.recordRef) return null
      // Older rows (approved before migration 0023) have no stored tree: derive it from the approved body.
      const blocks = (r.blocks !== null && r.blocks !== undefined ? validateBlocks(r.blocks) : null) ?? parseMarkup(r.body)
      const src: SyncSource = {
        action: r.action, portalId: articleId, slug: r.slug, subject: r.recordRef,
        fields: { title: r.title, summary: r.summary, body: r.body, language: r.language, topic: r.topic, keywords: r.keywords },
        department: r.department, approvedAt: r.approvedAt, blocks, readingMinutes: r.readingMinutes ?? readingMinutes(countWords(blocks)),
      }
      return src
    },

    async recordSync(articleId, o, now) {
      const at = new Date(now)
      if (o.ok) await pool.query(`update "article_sync" set "lastAttemptAt"=$2,"doneAt"=$2,"lastError"=null where "articleId"=$1`, [articleId, at])
      else await pool.query(`update "article_sync" set "lastAttemptAt"=$2,"lastError"=$3 where "articleId"=$1 and "doneAt" is null`, [articleId, at, o.error.slice(0, 200)])
    },

    async waiting(limit) {
      const { rows } = await pool.query<{ articleId: string }>(`select "articleId" from "article_sync" where "doneAt" is null order by "queuedAt" limit $1`, [limit])
      return rows.map((r) => r.articleId)
    },

    async owns(authorId, id) {
      if (!isArticleId(id)) return false
      return (await pool.query(`select 1 from "article" where "id"=$1 and "authorId"=$2`, [id, authorId])).rowCount === 1
    },
  }
}

const toItem = (r: { id: string; title: string; name: string; department: string; language: 'en' | 'ur'; rev: number; updatedAt: Date; fallback: boolean; republication: boolean }): QueueItem => ({
  id: r.id, title: r.title, authorName: r.name, department: r.department, language: r.language, rev: r.rev, submittedAt: r.updatedAt.getTime(), fallback: r.fallback, republication: r.republication,
})

/**
 * Submitted articles this person may decide: a reviewer in the author's department (never the author), or the Registrar's office where
 * that department has no active reviewer. One query, so the list and the open page cannot disagree.
 */
const VISIBLE_SELECT = `select a."id", a."title", u."name", ad."department", a."language", a."rev", a."updatedAt",
    (not exists (select 1 from "reviewer_role" r2 join "account_department" rd2 on rd2."userId" = r2."userId" and lower(rd2."department") = lower(ad."department")
                  where r2."userId" <> a."authorId" and ${ACTIVE('r2."userId"')})) as "fallback",
    exists (select 1 from "article_published" p where p."articleId" = a."id") as "republication"
  from "article" a join "user" u on u."id" = a."authorId" join "account_department" ad on ad."userId" = a."authorId"`
const VISIBLE_WHERE = `where a."status" = 'submitted' and a."authorId" <> $1 and ${ACTIVE('$1')} and (
    exists (select 1 from "reviewer_role" r join "account_department" rd on rd."userId" = r."userId" and lower(rd."department") = lower(ad."department") where r."userId" = $1)
    or (exists (select 1 from "verifier_role" v where v."userId" = $1)
        and not exists (select 1 from "reviewer_role" r3 join "account_department" rd3 on rd3."userId" = r3."userId" and lower(rd3."department") = lower(ad."department")
                         where r3."userId" <> a."authorId" and ${ACTIVE('r3."userId"')})))`

/** Inside the decision transaction: 'reviewer' (same department, share-locked role row), 'registrar' (department has no active reviewer), or null. */
async function decideKindFor(c: pg.PoolClient, userId: string, authorId: string): Promise<'reviewer' | 'registrar' | null> {
  if (userId === authorId) return null
  // An account that has left or is suspended decides nothing, whatever role rows it still holds.
  if ((await c.query(`select 1 where ${ACTIVE('$1')}`, [userId])).rowCount !== 1) return null
  const rev = await c.query(
    `select 1 from "reviewer_role" r join "account_department" rd on rd."userId" = r."userId"
       join "account_department" ad on lower(ad."department") = lower(rd."department") and ad."userId" = $2 where r."userId" = $1 for share of r`,
    [userId, authorId],
  )
  if (rev.rowCount === 1) return 'reviewer'
  const reg = await c.query(
    `select 1 from "verifier_role" v join "account_department" ad on ad."userId" = $2 where v."userId" = $1 and not ${HAS_REVIEWER('$2', 'ad."department"')} for share of v`,
    [userId, authorId],
  )
  return reg.rowCount === 1 ? 'registrar' : null
}

/** For a decision that found no submitted copy at that revision: 'stale' is told only to someone who could have decided it. */
async function canSee(c: pg.PoolClient, userId: string, _unused: unknown, articleId: string): Promise<boolean> {
  const a = await c.query<{ authorId: string }>(`select "authorId" from "article" where "id"=$1`, [articleId])
  if (!a.rows[0]) return false
  return (await decideKindFor(c, userId, a.rows[0].authorId)) !== null
}
