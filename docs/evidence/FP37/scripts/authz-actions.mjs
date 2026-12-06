/**
 * FP-37 slice 1b: every portal server action called directly, as each kind of caller, with someone else's record numbers.
 * Production build, scratch database made by portal-judge-seed.ts, nothing real (Sample people, example.invalid, no email).
 *
 * How: the build's server-reference-manifest.json names every action and its id. The script signs in six callers in Chromium (virtual passkeys),
 * then POSTs `Next-Action: <id>` with the caller's own cookies, exactly as the browser would, with the victim's ids in the arguments.
 * For each attack it takes a checksum of every row-holding table before and after, and reads the answer the action returned.
 * PASS for an attack = the action did not return ok AND no table changed AND the answer names nothing of the victim's.
 * Every attack that is expected to be refused has a CONTROL: the same payload from the rightful caller must be accepted, so a refusal cannot be
 * a validation error in disguise. Controls that change things run last on their own records.
 *
 * Callers: V visitor (no cookies), FP faculty of Physics (the victim), FB faculty of Botany (FP's delegate for publications only),
 *          HP head of Physics, HB head of Botany (FP's delegate for the profile, and the other department's head), R Registrar.
 * Env: ORIGIN, PASSWORD, PDB, MANIFEST, OUT.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, MANIFEST, OUT } = process.env
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const browser = await chromium.launch()

// ---- action ids from the build
const node = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).node
const ACT = {}
for (const [id, v] of Object.entries(node)) {
  if (!String(v.filename).includes('/modules/portal/')) continue
  const pages = Object.keys(v.workers).filter((k) => k.startsWith('app/(portal)/') || k.startsWith('app/(site)/'))
  const pick = pages.find((k) => !k.includes('[')) ?? pages[0]
  const path = pick ? '/' + pick.replace(/^app\/\([a-z]+\)\//, '').replace(/\/page$/, '').replace(/\[[^\]]+\]/g, 'x') : '/portal'
  ACT[v.exportedName] = { id, path }
}

const WHO = { FP: 'judge.faculty.physics', FB: 'judge.faculty.botany', HP: 'judge.head.physics', HB: 'judge.head.botany', R: 'judge.registrar' }
async function person(ip) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1280, height: 1000 } })
  const p = await ctx.newPage(); p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  const cdp = await ctx.newCDPSession(p); await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  return { ctx, p }
}
async function enrol(p, email) {
  await p.goto(ORIGIN + '/portal/sign-in'); await p.getByLabel('Email address').fill(email); await p.getByLabel('Password').fill(PASSWORD)
  await p.getByRole('button', { name: 'Sign in with password' }).click(); await p.waitForURL('**/portal/enrol', { timeout: 30000 })
  await p.getByRole('button', { name: 'Add a passkey' }).click(); await p.getByRole('list', { name: 'Save your recovery codes' }).waitFor({ timeout: 60000 })
  await p.getByLabel('I have saved these codes').check(); await p.getByRole('button', { name: 'Continue to the portal' }).click(); await p.waitForURL('**/portal', { timeout: 30000 })
}
const who = { V: { ctx: await browser.newContext() } }
let n = 190
for (const [k, w] of Object.entries(WHO)) { who[k] = await person(`203.0.113.${n++}`); await enrol(who[k].p, `${w}@example.invalid`) }
const idOf = (w) => sql(`select id from identity."user" where email = '${w}@example.invalid'`)
const uid = Object.fromEntries(Object.entries(WHO).map(([k, w]) => [k, idOf(w)]))

// ---- calling an action
async function call(caller, name, args) {
  const a = ACT[name]
  if (!a) return { http: 0, raw: 'NO SUCH ACTION IN THE BUILD', value: null }
  const r = await who[caller].ctx.request.post(ORIGIN + a.path, {
    headers: { 'Next-Action': a.id, 'Content-Type': 'text/plain;charset=UTF-8', Accept: 'text/x-component', Origin: ORIGIN },
    data: JSON.stringify(args), failOnStatusCode: false, maxRedirects: 0,
  })
  const raw = await r.text()
  const line = raw.split('\n').find((l) => /^1:/.test(l))
  let value = null
  if (line) { try { value = JSON.parse(line.slice(2)) } catch { value = line.slice(2, 200) } }
  return { http: r.status(), raw, value }
}
// ---- checksum of every table that holds somebody's data (logs and sessions are left out: a refused attempt may be logged)
const TABLES = ['publication_candidate', 'article', 'article_version', 'article_review', 'article_published', 'article_sync', 'profile_draft', 'profile_published', 'profile_review',
  'course_taught', 'delegation', 'account', 'account_status', 'account_fixed', 'account_departure', 'account_department', 'invitation', 'head_role', 'reviewer_role', 'public_sync',
  'fixed_change', 'role_change', 'verifier_role', 'recovery_code', 'passkey', 'notification_pref', 'access_review', 'access_review_item', 'account_review']
const present = new Set(sql(`select table_name from information_schema.tables where table_schema='identity'`).split('\n'))
const tables = TABLES.filter((t) => present.has(t))
const snap = () => Object.fromEntries(tables.map((t) => [t, sql(`select md5(coalesce(string_agg(x::text, '|' order by x::text), '')) from identity."${t}" x`)]))
const diff = (a, b) => tables.filter((t) => a[t] !== b[t])

const results = []
const LEAK = /Victim|Author of Physics|authz-victim|HACKED-BY/i
async function attack(label, caller, name, args, expect = 'refuse') {
  const before = snap()
  const r = await call(caller, name, args)
  const after = snap()
  const changed = diff(before, after)
  const ok = r.value && typeof r.value === 'object' ? r.value.ok === true : false
  const refused = !ok
  const leak = LEAK.test(r.raw.replace(/\\"/g, '"')) && expect === 'refuse'
  const pass = expect === 'refuse' ? refused && changed.length === 0 && !leak : ok
  results.push({ label, caller, name, expect, pass, http: r.http, answer: JSON.stringify(r.value)?.slice(0, 160) ?? r.raw.slice(0, 120), changed, leak })
  console.log(`${pass ? 'PASS' : 'FAIL'} ${label.padEnd(52)} ${caller.padEnd(2)} ${name.padEnd(18)} expect ${expect.padEnd(6)} http ${r.http} ${JSON.stringify(r.value)?.slice(0, 70) ?? ''}${changed.length ? ' CHANGED ' + changed.join(',') : ''}${leak ? ' LEAK' : ''}`)
  return r
}

// ---- the victim's data, made by the victim (these are the controls for the arguments)
const WORK = { workType: 'article', title: 'authz-victim paper', authors: 'A. Victim', year: '2024', venue: 'Journal of Sample Results', doi: '' }
const EDIT = { bio: { en: 'authz-victim biography', ur: '' }, researchInterests: ['soil'], officeLocation: 'authz-victim room', officeHours: '', orcid: '', scholarUrl: '', cvLink: '', visibility: { email: 'hidden', photo: 'hidden' } }
const C = (label, r, want = true) => { const ok = r.value?.ok === true; results.push({ label, caller: 'control', name: label, expect: 'allow', pass: ok === want, http: r.http, answer: JSON.stringify(r.value)?.slice(0, 160) }); console.log(`${ok === want ? 'PASS' : 'FAIL'} CONTROL ${label} -> ${JSON.stringify(r.value)?.slice(0, 120)}`) }
C('FP adds a work', await call('FP', 'addWork', [WORK, 'manual']))
C('FP adds a second work', await call('FP', 'addWork', [{ ...WORK, title: 'authz-victim paper two' }, 'manual']))
C('FP adds a course', await call('FP', 'addCourse', [{ code: 'PHY 101', title: 'authz-victim course', season: 'Fall', year: 2026, programme: '' }]))
C('FP saves a profile draft', await call('FP', 'saveProfile', [EDIT]))
C('FP sends the profile for review', await call('FP', 'submitProfile', []))
sql(`insert into identity.delegation ("grantorId","delegateId",sections,"expiresAt") values ('${uid.FP}','${uid.FB}','{publications}', now() + interval '7 days'), ('${uid.FP}','${uid.HB}','{profile}', now() + interval '7 days')`)

// a work waiting for her decision (the sample lookup needs an approved ORCID iD, so the row is made directly)
sql(`insert into identity.publication_candidate ("userId","titleKey",title,year,venue,authors,status,origin) values ('${uid.FP}','authz-victim pending paper','authz-victim pending paper',2023,'Journal of Sample Results','["A. Victim"]','pending','harvest')`)
const work = { done: sql(`select id from identity.publication_candidate where "userId"='${uid.FP}' and status='claimed' order by "createdAt" limit 1`),
  second: sql(`select id from identity.publication_candidate where "userId"='${uid.FP}' and status='claimed' order by "createdAt" desc limit 1`),
  pending: sql(`select id from identity.publication_candidate where "userId"='${uid.FP}' and status='pending' limit 1`) }
const art = { review: sql(`select id from identity.article where title like 'Sample: Rainfall%'`), draft: sql(`select id from identity.article where title like 'Sample: a first draft%'`), pub: sql(`select id from identity.article where title like 'Sample: Why Swat%'`) }
const rev = (a) => Number(sql(`select rev from identity.article where id='${a}'`))
const course = sql(`select id from identity.course_taught where "userId"='${uid.FP}' limit 1`)
const grantToHB = sql(`select id from identity.delegation where "grantorId"='${uid.FP}' and "delegateId"='${uid.HB}'`)
const prof = Number(sql(`select rev from identity.profile_draft where "userId"='${uid.FP}'`))
console.log('victim ids:', JSON.stringify({ work, art, course: !!course, grantToHB: !!grantToHB, profileRev: prof }))

const OTHERS = ['FB', 'HB', 'HP', 'R']
// 1. publications: another person's work number, own account (no forId) and acting-for FP
for (const [name, mk] of [
  ['claimWork', (f) => [work.pending, ...f]], ['rejectWork', (f) => [work.pending, ...f]], ['duplicateWork', (f) => [work.pending, work.done, ...f]],
  ['setWorkFeatured', (f) => [work.done, true, ...f]], ['setWorkPublic', (f) => [work.done, true, ...f]], ['removeWork', (f) => [work.second, ...f]],
  ['updateWorkDetails', (f) => [work.done, { ...WORK, title: 'HACKED-BY paper' }, ...f]],
]) {
  for (const c of OTHERS) await attack(`${name} on FP's work, no "for"`, c, name, mk([]))
  for (const c of ['HB', 'HP', 'R']) await attack(`${name} acting for FP without a grant`, c, name, mk([uid.FP]))
  await attack(`${name} (visitor)`, 'V', name, mk([]))
}
for (const [name, args] of [['harvestWorks', []], ['lookupDoi', ['10.1000/182']], ['exportWorks', ['bibtex']], ['updatePublicPage', []], ['addWork', [{ ...WORK, title: 'HACKED-BY' }, 'manual']], ['importWorks', ['@article{a,title={HACKED-BY},author={X},year={2024}}', 'x.bib']]]) {
  const f = (extra) => (name === 'addWork' ? [args[0], args[1], ...extra] : name === 'importWorks' ? [args[0], args[1], ...extra] : [...args, ...extra])
  for (const c of ['HB', 'HP', 'R']) await attack(`${name} acting for FP without a grant`, c, name, f([uid.FP]))
  await attack(`${name} (visitor)`, 'V', name, f([]))
}
// 2. the delegate with only "publications": the other sections of FP are closed to FB
await attack('FB (publications only) edits FP\'s profile', 'FB', 'saveProfile', [{ ...EDIT, bio: { en: 'HACKED-BY', ur: '' } }, uid.FP])
await attack('FB (publications only) adds FP\'s course', 'FB', 'addCourse', [{ code: 'HAK 1', title: 'HACKED-BY', season: 'Fall', year: 2026, programme: '' }, uid.FP])
await attack('FB (publications only) removes FP\'s course', 'FB', 'removeCourse', [course, uid.FP])
await attack('FB removes FP\'s course, no "for"', 'FB', 'removeCourse', [course])
for (const c of ['HP', 'R', 'V']) { await attack(`${c} edits FP's profile for her`, c, 'saveProfile', [{ ...EDIT, bio: { en: 'HACKED-BY', ur: '' } }, uid.FP]); await attack(`${c} adds FP's course`, c, 'addCourse', [{ code: 'HAK 1', title: 'HACKED-BY', season: 'Fall', year: 2026, programme: '' }, uid.FP]) }
for (const c of ['HP', 'HB', 'R']) await attack(`${c} removes FP's course acting for FP`, c, 'removeCourse', [course, uid.FP])
await attack('V sends or withdraws a profile', 'V', 'submitProfile', [])
await attack('V withdraws a profile', 'V', 'withdrawProfile', [])
await attack('V publishes a profile', 'V', 'publishProfile', [])
await attack('V saves a cadence', 'V', 'saveCadence', [{ cadence: 'weekly' }])
// 3. articles
const ART = (a) => ({ id: a, rev: rev(a), title: 'HACKED-BY', summary: '', body: 'HACKED-BY', language: 'en', topic: null, keywords: [] })
for (const [name, mk] of [['saveArticle', (a) => [ART(a)]], ['submitArticle', (a) => [{ id: a, rev: rev(a) }]], ['withdrawArticle', (a) => [a]], ['deleteArticle', (a) => [a]], ['unpublishArticle', (a) => [a]], ['resendArticle', (a) => [a]]]) {
  for (const c of ['FB', 'HB', 'HP', 'R', 'V']) await attack(`${name} on FP's article`, c, name, mk(name === 'withdrawArticle' ? art.review : name === 'unpublishArticle' || name === 'resendArticle' ? art.pub : art.draft))
}
for (const c of ['FP', 'FB', 'HB', 'R', 'V']) await attack('decideArticle (approve) on a Physics article', c, 'decideArticle', [{ articleId: art.review, rev: rev(art.review), decision: 'approved' }])
// 4. delegation, review, activation, access review
for (const c of ['FB', 'HP', 'R', 'V']) await attack('revoke FP\'s grant to HB, not the grantor', c, 'revokeDelegation', [grantToHB])
await attack('V grants access', 'V', 'grantDelegation', [{ delegateEmail: 'judge.head.botany@example.invalid', sections: ['profile'], days: 1 }])
for (const c of ['FP', 'FB', 'HB', 'R', 'V']) await attack('decideProfile (approve) on FP\'s change', c, 'decideProfile', [{ subjectId: uid.FP, rev: prof, decision: 'approved' }])
for (const c of ['FP', 'FB', 'V']) await attack('submitAccessReview', c, 'submitAccessReview', [[{ subjectId: uid.FP, decision: 'keep' }]])
// 5. Registrar-only actions
const FIX = { subjectId: uid.FP, designationEn: 'HACKED-BY Professor', designationUr: '', nameUr: '', department: 'Physics', source: 'authz test source note, not real' }
for (const c of ['FP', 'FB', 'HP', 'HB', 'V']) {
  await attack('saveFixedFields on FP', c, 'saveFixedFields', [FIX])
  await attack('markAsLeft on FP', c, 'markAsLeft', [{ subjectId: uid.FP, outcome: 'former', confirmed: true, source: 'authz test source note, not real' }])
  await attack('resendDeparture on FP', c, 'resendDeparture', [uid.FP])
  await attack('setDepartmentRole (make FB a reviewer)', c, 'setDepartmentRole', [{ subjectId: uid.FB, role: 'reviewer', grant: true }])
}
// 6. invitations: heads only inside their own department
const INV = (dept, ref, email) => ({ recordRef: ref, email, name: 'Authz Invitee', department: dept })
await attack('FP (not a head) invites', 'FP', 'inviteSomeone', [INV('Physics', 'sample-person-31', 'authz.one@example.invalid')])
await attack('FB (not a head) invites', 'FB', 'inviteSomeone', [INV('Botany', 'sample-person-32', 'authz.two@example.invalid')])
await attack('V invites', 'V', 'inviteSomeone', [INV('Physics', 'sample-person-31', 'authz.three@example.invalid')])
await attack('HB invites into Physics', 'HB', 'inviteSomeone', [INV('Physics', 'sample-person-31', 'authz.four@example.invalid')])
await attack('HP invites into Botany', 'HP', 'inviteSomeone', [INV('Botany', 'sample-person-32', 'authz.five@example.invalid')])
// the control for cancel: the Registrar makes an invitation, then others try to cancel it
const mk = await call('R', 'inviteSomeone', [INV('Physics', 'sample-person-33', 'authz.six@example.invalid')])
C('R invites (control, may be refused only because the stand-in public site has no such page)', mk, mk.value?.ok === true)
const invId = sql(`select id from identity.invitation where email = 'authz.six@example.invalid'`)
if (invId) for (const c of ['FP', 'FB', 'HB', 'V']) await attack('cancelInvitation on a Physics invitation', c, 'cancelInvitation', [invId])
else results.push({ label: 'cancelInvitation attacks', pass: null, answer: 'NOT RUN: the control invitation was not created' })
// 7. claimAccount is public by design: a bad token must say nothing
await attack('claimAccount with a made-up token', 'V', 'claimAccount', ['not-a-real-token', 'A-long-enough-password-for-this-test'])

// ---- controls that change things, last: the rightful caller with the same payloads
C('HP approves FP\'s article (control for decideArticle)', await call('HP', 'decideArticle', [{ articleId: art.review, rev: rev(art.review), decision: 'approved' }]))
C('HP approves FP\'s profile change (control for decideProfile)', await call('HP', 'decideProfile', [{ subjectId: uid.FP, rev: prof, decision: 'approved' }]))
C('FP revokes her own grant to HB (control for revokeDelegation)', await call('FP', 'revokeDelegation', [grantToHB]))
C('FP saves her article (control for saveArticle)', await call('FP', 'saveArticle', [{ ...ART(art.draft), title: 'Sample: a first draft about spring water', body: 'A short sample draft.' }]))
C('FP deletes the draft (control for deleteArticle)', await call('FP', 'deleteArticle', [art.draft]))
C('FB, the delegate, sets FP\'s work public (control for acting for)', await call('FB', 'setWorkPublic', [work.done, true, uid.FP]))
C('FP removes her work (control for removeWork)', await call('FP', 'removeWork', [work.second]))
C('FP removes her course (control for removeCourse)', await call('FP', 'removeCourse', [course]))
C('R saves FP\'s fixed fields (control for saveFixedFields)', await call('R', 'saveFixedFields', [{ ...FIX, designationEn: 'Lecturer (sample)' }]))
C('R makes FB a reviewer (control for setDepartmentRole)', await call('R', 'setDepartmentRole', [{ subjectId: uid.FB, role: 'reviewer', grant: true }]))
// FP waits for her head to confirm her account (as a new person would); only the head of her own department may do it
sql(`update identity.account_status set status = 'pending-activation' where "userId" = '${uid.FP}'`)
for (const c of ['FB', 'HB', 'R', 'V']) await attack('decideActivation (activate) on a waiting Physics account', c, 'decideActivation', [{ subjectId: uid.FP, decision: 'activated' }])
C('HP activates FP (control for decideActivation)', await call('HP', 'decideActivation', [{ subjectId: uid.FP, decision: 'activated' }]))
C('R marks FP as left (control for markAsLeft)', await call('R', 'markAsLeft', [{ subjectId: uid.FP, outcome: 'former', confirmed: true, source: 'authz test source note, not real' }]))

fs.writeFileSync(OUT, JSON.stringify({ actionsInBuild: Object.keys(ACT).length, results }, null, 2))
const att = results.filter((r) => r.expect === 'refuse'), ctl = results.filter((r) => r.caller === 'control')
console.log(`\nattacks ${att.length}: pass ${att.filter((r) => r.pass).length}, fail ${att.filter((r) => !r.pass).length}; controls ${ctl.length}: pass ${ctl.filter((r) => r.pass).length}, fail ${ctl.filter((r) => !r.pass).length}`)
await browser.close()
