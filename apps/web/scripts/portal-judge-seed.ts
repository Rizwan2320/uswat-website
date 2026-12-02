/**
 * Sample judge accounts and example articles for a DEMO portal database (FP-29). Everything is invented; the portal's
 * "Sample portal for demonstration" banner says so on every page. Safe to run twice: accounts that exist are kept, and an article that
 * exists (same author, same title) is kept.
 *
 *   PORTAL_ENABLED=true PORTAL_ORIGIN=... PORTAL_AUTH_SECRET=... PORTAL_DATABASE_URL=postgres://... \
 *   PORTAL_JUDGE_PASSWORD='<12 or more characters, not in the repo>' npx tsx scripts/portal-judge-seed.ts
 *
 * Target guard: the same as the other identity scripts (a local database unless IDENTITY_ALLOW_REMOTE is set). A remote database
 * also needs PORTAL_JUDGE_CONFIRM set to the database's name. Seeding the live portal database is the owner's decision, not the script's.
 */
import { createPortalAuth } from '../src/modules/identity/auth'
import { createPgStatusStore } from '../src/modules/identity/accountStatus'
import { readPortalConfig } from '../src/modules/identity/config'
import { closeIdentityPool, getIdentityPool } from '../src/modules/identity/db'
import { assertSafeTarget } from '../src/modules/identity/migrate'
import { createPgArticleStore } from '../src/modules/portal/articles/pgStore'
import type { ArticleFields } from '../src/modules/portal/articles/types'
import { createPgRoleStore } from '../src/modules/portal/review/roles'

export type Judge = { email: string; name: string; department: string; reviewer: boolean; head: boolean; verifier: boolean; recordRef: string | null }
export const JUDGES: readonly Judge[] = [
  { email: 'judge.registrar@example.invalid', name: 'Registrar (Sample)', department: 'Registrar’s Office', reviewer: false, head: false, verifier: true, recordRef: null },
  { email: 'judge.head.physics@example.invalid', name: 'Dr Head of Physics (Sample)', department: 'Physics', reviewer: true, head: true, verifier: false, recordRef: null },
  { email: 'judge.faculty.physics@example.invalid', name: 'Dr Author of Physics (Sample)', department: 'Physics', reviewer: false, head: false, verifier: false, recordRef: 'sample-author-physics' },
  { email: 'judge.head.botany@example.invalid', name: 'Dr Head of Botany (Sample)', department: 'Botany', reviewer: true, head: true, verifier: false, recordRef: null },
  { email: 'judge.faculty.botany@example.invalid', name: 'Dr Author of Botany (Sample)', department: 'Botany', reviewer: false, head: false, verifier: false, recordRef: 'sample-author-botany' },
]

const FILLER = ' This is sample text written for the demonstration. It is not about a real study and it is not by a real person.'
const para = (s: string) => s + FILLER

export const ARTICLES: { author: string; fields: ArticleFields; then: 'draft' | 'submit' | 'publish' | 'return' }[] = [
  {
    author: 'judge.faculty.physics@example.invalid',
    then: 'submit',
    fields: {
      title: 'Sample: Rainfall and terrace soils in the Swat valley',
      summary: 'A sample article waiting for the head of Physics to read it.',
      language: 'en', topic: 'environment', keywords: ['rainfall', 'terraces', 'soil'],
      body: ['## What we looked at', para('Sample paragraph one about rainfall on the valley terraces.'), para('Sample paragraph two about how the soil holds **water** after heavy rain.'), '- terraces', '- springs', '- fields', para('Sample closing paragraph. Read the [sample report](https://example.org/sample-report).')].join('\n\n'),
    },
  },
  {
    author: 'judge.faculty.physics@example.invalid',
    then: 'draft',
    fields: { title: 'Sample: a first draft about spring water', summary: '', language: 'en', topic: null, keywords: [], body: 'A short sample draft that is not finished yet. Open it to try the toolbar, the preview and the checklist.' },
  },
  {
    author: 'judge.faculty.physics@example.invalid',
    then: 'publish',
    fields: {
      title: 'Sample: Why Swat’s terraces matter',
      summary: 'A sample article that the head of Physics has already approved.',
      language: 'en', topic: 'community', keywords: ['terraces', 'farming'],
      body: ['## Why terraces matter', para('Sample paragraph about farming on steep land.'), para('Sample paragraph about sharing water between neighbours.'), '> Sample quotation: the valley remembers its water.', para('Sample closing paragraph.')].join('\n\n'),
    },
  },
  {
    author: 'judge.faculty.botany@example.invalid',
    then: 'return',
    fields: {
      title: 'Sample: Wild plants along the river path',
      summary: 'A sample article that the head of Botany sent back with comments.',
      language: 'en', topic: 'research', keywords: ['plants', 'river'],
      body: [para('Sample first paragraph about plants that grow near the river.'), para('Sample second paragraph that mentions a count of plants without saying how they were counted.'), para('Sample third paragraph about the season of the survey.'), para('Sample fourth paragraph that ends without a conclusion.')].join('\n\n'),
    },
  },
]

export const RETURN_NOTE = 'Please see the comments on the second and fourth paragraphs.'
export const RETURN_COMMENTS = [
  { block: 1, text: 'How were the plants counted? Add one sentence about the method.' },
  { block: 3, text: 'End with a sentence that says what the reader should take from this.' },
]

async function main(): Promise<void> {
  const url = process.env.PORTAL_DATABASE_URL
  const password = process.env.PORTAL_JUDGE_PASSWORD ?? ''
  const config = readPortalConfig(process.env)
  if (!url || !config.enabled || password.length < 12) {
    console.error('Needs PORTAL_DATABASE_URL, the portal settings (PORTAL_ENABLED, PORTAL_ORIGIN, PORTAL_AUTH_SECRET) and PORTAL_JUDGE_PASSWORD of 12 or more characters.')
    process.exit(2)
  }
  assertSafeTarget(url, process.env)
  const remote = !/^postgres(ql)?:\/\/[^@/]*@?(localhost|127\.0\.0\.1)(:|\/|$)/.test(url)
  const dbName = new URL(url).pathname.replace(/^\//, '')
  if (remote && process.env.PORTAL_JUDGE_CONFIRM !== dbName) {
    console.error(`This is not a local database. Set PORTAL_JUDGE_CONFIRM=${dbName} to confirm that you mean to put Sample judge accounts there.`)
    process.exit(2)
  }
  const pool = getIdentityPool(url)
  const auth = createPortalAuth(config)
  const roles = createPgRoleStore(pool)
  const status = createPgStatusStore(pool)
  const articles = createPgArticleStore(pool)
  const now = Date.now()
  const idOf = async (email: string) => (await pool.query<{ id: string }>(`select "id" from "user" where lower("email") = lower($1)`, [email])).rows[0]?.id ?? null
  const made: string[] = []

  for (const j of JUDGES) {
    let id = await idOf(j.email)
    if (!id) {
      const r = await auth.api.signUpEmail({ body: { email: j.email, password, name: j.name } })
      id = r.user.id
      made.push(j.email)
    }
    await roles.setDepartment(j.email, j.department)
    if (j.reviewer) await roles.grantReviewer(j.email)
    if (j.head) await roles.grantHead(j.email)
    if (j.verifier) await roles.grantVerifier(j.email)
    await status.set(id, 'active', now)
    if (j.recordRef) await pool.query(`update "account_status" set "recordRef" = $2 where "userId" = $1`, [id, j.recordRef])
  }

  let articlesMade = 0
  for (const a of ARTICLES) {
    const authorId = (await idOf(a.author))!
    // An article that already exists (same author, same title) is kept as it is, so a second run changes nothing.
    if ((await pool.query(`select 1 from "article" where "authorId" = $1 and "title" = $2`, [authorId, a.fields.title])).rowCount) continue
    const saved = await articles.save(authorId, null, null, a.fields, now)
    if (!saved.ok) throw new Error(`could not save "${a.fields.title}": ${saved.reason}${saved.why ? ` (${saved.why})` : ''}`)
    articlesMade++
    if (a.then === 'draft') continue
    const sent = await articles.submit(authorId, saved.id, saved.rev, now)
    if (sent !== 'ok') throw new Error(`could not submit "${a.fields.title}": ${String(sent)}`)
    if (a.then === 'submit') continue
    const head = (await idOf(a.author.includes('botany') ? 'judge.head.botany@example.invalid' : 'judge.head.physics@example.invalid'))!
    const decided = await articles.decide(
      head,
      a.then === 'publish' ? { articleId: saved.id, rev: saved.rev, decision: 'approved', note: null, comments: [] } : { articleId: saved.id, rev: saved.rev, decision: 'changes-requested', note: RETURN_NOTE, comments: RETURN_COMMENTS },
      now,
    )
    if (decided !== 'ok') throw new Error(`could not decide "${a.fields.title}": ${decided}`)
  }
  console.log(JSON.stringify({ accountsCreated: made.length, accountsKept: JUDGES.length - made.length, articlesCreated: articlesMade }))
  await closeIdentityPool()
}
main().then(
  () => process.exit(0),
  (e) => {
    console.error(String(e))
    process.exit(1)
  },
)
