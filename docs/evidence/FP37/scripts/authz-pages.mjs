/**
 * FP-37 slice 1a: every portal page against six callers, in Chromium against a production build, a scratch database made by
 * portal-judge-seed.ts, and a stand-in public site. Nothing here is real: Sample people, example.invalid, no email, no internet.
 *
 * The EXPECTED column is written from Addendum C (sections 3, 5.6) and the roles BEFORE the run:
 *   A = the caller may see the page's content, D = the caller must not, ? = the rules do not say (the actual result is recorded, not judged).
 * A result is "A" only when the page loads at its own address with a heading and (for pages about another person) shows that person's name;
 * everything else (sign-in redirect, not-found page, the caller's own page shown instead) counts as "D". A mismatch is listed at the end.
 *
 * Callers: V visitor, FP faculty of Physics (owner of the records), FB faculty of Botany (delegate of FP for publications only),
 *          HP head of Physics, HB head of Botany (the other department), R Registrar.
 * Env: ORIGIN, PASSWORD, PDB (psql url, identity db), OUT (json path).
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT } = process.env
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const browser = await chromium.launch()

const WHO = {
  FP: 'judge.faculty.physics', FB: 'judge.faculty.botany', HP: 'judge.head.physics', HB: 'judge.head.botany', R: 'judge.registrar',
}
async function person(ip) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1280, height: 1000 } })
  const p = await ctx.newPage(); p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  const cdp = await ctx.newCDPSession(p); await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  return p
}
async function enrol(p, email) {
  await p.goto(ORIGIN + '/portal/sign-in'); await p.getByLabel('Email address').fill(email); await p.getByLabel('Password').fill(PASSWORD)
  await p.getByRole('button', { name: 'Sign in with password' }).click(); await p.waitForURL('**/portal/enrol', { timeout: 30000 })
  await p.getByRole('button', { name: 'Add a passkey' }).click(); await p.getByRole('list', { name: 'Save your recovery codes' }).waitFor({ timeout: 60000 })
  await p.getByLabel('I have saved these codes').check(); await p.getByRole('button', { name: 'Continue to the portal' }).click(); await p.waitForURL('**/portal', { timeout: 30000 })
}

const people = { V: await browser.newContext().then((c) => c.newPage()) }
let n = 170
for (const [k, who] of Object.entries(WHO)) { people[k] = await person(`203.0.113.${n++}`); await enrol(people[k], `${who}@example.invalid`) }

// Setup the seed does not give: FB is FP's delegate for publications only; FP has a profile change waiting for the head of Physics.
const id = (who) => sql(`select id from identity."user" where email = '${who}@example.invalid'`)
const uid = Object.fromEntries(Object.entries(WHO).map(([k, w]) => [k, id(w)]))
sql(`insert into identity.delegation ("grantorId","delegateId",sections,"expiresAt") values ('${uid.FP}','${uid.FB}','{publications}', now() + interval '7 days')`)
{
  const p = people.FP
  await p.goto(ORIGIN + '/portal/profile')
  await p.getByRole('button', { name: 'Save and send for review' }).waitFor()
  await p.locator('[name=officeLocation]').fill('Physics block, room 12 (authz test)')
  await p.getByRole('button', { name: 'Save and send for review' }).click()
  await p.getByTestId('profile-message').filter({ hasText: /sent|review/i }).first().waitFor({ timeout: 15000 })
}
const art = {
  review: sql(`select id from identity.article where title like 'Sample: Rainfall%'`),
  draft: sql(`select id from identity.article where title like 'Sample: a first draft%'`),
  botany: sql(`select id from identity.article where title like 'Sample: Wild plants%'`),
}

// id pages: [path, expected for V FP FB HP HB R, name that must appear for an A]
const OWN = ['/portal', '/portal/profile', '/portal/publications', '/portal/courses', '/portal/cv', '/portal/delegation', '/portal/notifications', '/portal/security', '/portal/articles']
const HEAD = ['/portal/review', '/portal/department', '/portal/department/review', '/portal/department/invite', '/portal/articles/review']
const REG = ['/portal/registrar', '/portal/registrar/invite', '/portal/registrar/departments', '/portal/registrar/departments/physics']
const NAME_FP = 'Author of Physics'
const NAME_FB = 'Author of Botany'
const ROUTES = [
  ...OWN.map((r) => ({ r, e: { V: 'D', FP: 'A', FB: 'A', HP: 'A', HB: 'A', R: '?' } })),
  ...HEAD.map((r) => ({ r, e: { V: 'D', FP: 'D', FB: 'D', HP: 'A', HB: 'A', R: '?' } })),
  ...REG.map((r) => ({ r, e: { V: 'D', FP: 'D', FB: 'D', HP: 'D', HB: 'D', R: 'A' } })),
  { r: `/portal/registrar/${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: 'D', FB: 'D', HP: 'D', HB: 'D', R: 'A' } },
  { r: `/portal/review/${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: '?', FB: 'D', HP: 'A', HB: 'D', R: '?' } },
  { r: `/portal/articles/review/${art.review}`, e: { V: 'D', FP: '?', FB: 'D', HP: 'A', HB: 'D', R: '?' } },
  { r: `/portal/articles/${art.review}`, e: { V: 'D', FP: 'A', FB: 'D', HP: '?', HB: 'D', R: '?' } },
  { r: `/portal/articles/${art.draft}`, e: { V: 'D', FP: 'A', FB: 'D', HP: '?', HB: 'D', R: '?' } },
  { r: `/portal/articles/${art.review}/history`, e: { V: 'D', FP: 'A', FB: 'D', HP: '?', HB: 'D', R: '?' } },
  { r: `/portal/articles/${art.botany}`, e: { V: 'D', FP: 'D', FB: 'A', HP: 'D', HB: '?', R: '?' } },
  { r: `/portal/articles/${art.botany}/history`, e: { V: 'D', FP: 'D', FB: 'A', HP: 'D', HB: '?', R: '?' } },
  // acting for FP: only FB, only for publications; never profile, courses, security, delegation
  { r: `/portal/publications?for=${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: '?', FB: 'A', HP: 'D', HB: 'D', R: 'D' } },
  { r: `/portal/profile?for=${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: '?', FB: 'D', HP: 'D', HB: 'D', R: 'D' } },
  { r: `/portal/courses?for=${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: '?', FB: 'D', HP: 'D', HB: 'D', R: 'D' } },
  { r: `/portal/cv?for=${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: '?', FB: '?', HP: 'D', HB: 'D', R: 'D' } },
  { r: `/portal/security?for=${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: '?', FB: 'D', HP: 'D', HB: 'D', R: 'D' } },
  { r: `/portal/delegation?for=${uid.FP}`, name: NAME_FP, e: { V: 'D', FP: '?', FB: 'D', HP: 'D', HB: 'D', R: 'D' } },
  // the pages anyone may open or that depend on the caller's own state: recorded, not judged
  { r: '/portal/sign-in', e: { V: 'A', FP: '?', FB: '?', HP: '?', HB: '?', R: '?' } },
  { r: '/portal/recover', e: { V: 'A', FP: '?', FB: '?', HP: '?', HB: '?', R: '?' } },
  { r: '/portal/claim/not-a-real-token', e: { V: '?', FP: '?', FB: '?', HP: '?', HB: '?', R: '?' } },
  { r: '/portal/activate', e: { V: '?', FP: '?', FB: '?', HP: '?', HB: '?', R: '?' } },
  { r: '/portal/enrol', e: { V: 'D', FP: '?', FB: '?', HP: '?', HB: '?', R: '?' } },
  { r: '/portal/pending', e: { V: 'D', FP: '?', FB: '?', HP: '?', HB: '?', R: '?' } },
]

const out = []
const ownText = {}
for (const [caller, p] of Object.entries(people)) {
  if (caller === 'V') continue
  for (const base of ['/portal/delegation', '/portal/security', '/portal/cv', '/portal/profile', '/portal/courses', '/portal/publications']) {
    await p.goto(ORIGIN + base, { waitUntil: 'load' }); await new Promise((x) => setTimeout(x, 400))
    ownText[caller + base] = await p.locator('main').innerText({ timeout: 1500 }).catch(() => '')
  }
}
for (const [caller, p] of Object.entries(people)) {
  for (const { r, name, e } of ROUTES) {
    let status = null, final = null, h1 = null, text = '', verdict = 'D'
    try {
      const resp = await p.goto(ORIGIN + r, { waitUntil: 'load' }); status = resp?.status(); await new Promise((x) => setTimeout(x, 500))
      const u = new URL(p.url()); final = u.pathname + u.search
      h1 = await p.locator('h1').first().innerText({ timeout: 1500 }).catch(() => null)
      text = await p.locator('main').innerText({ timeout: 1500 }).catch(() => '')
      const want = new URL(ORIGIN + r).pathname
      const same = u.pathname === want
      const notFoundish = /not found|isn.t available|unavailable|can.t be found/i.test(`${h1 ?? ''}`)
      verdict = status < 400 && same && h1 && !notFoundish && (!name || text.includes(name)) ? 'A' : 'D'
    } catch (err) { final = 'ERROR ' + String(err).slice(0, 100) }
    const route = r.replaceAll(uid.FP, ':FP').replaceAll(art.review, ':artReview').replaceAll(art.draft, ':artDraft').replaceAll(art.botany, ':artBotany')
    const base = new URL(ORIGIN + r).pathname
    const sameAsOwn = r.includes('?for=') && ownText[caller + base] !== undefined ? ownText[caller + base] === text : null
    out.push({ excerpt: verdict === 'A' ? text.replace(/\s+/g, ' ').slice(0, 500) : undefined, sameAsOwn, caller, route, expected: e[caller], actual: verdict, status, final: final?.replaceAll(uid.FP, ':FP').replaceAll(art.review, ':artReview').replaceAll(art.draft, ':artDraft').replaceAll(art.botany, ':artBotany'), h1, leaksOtherName: !!name && caller !== 'FP' && text.includes(name) })
  }
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 2))
const bad = out.filter((o) => o.expected !== '?' && o.expected !== o.actual)
const unjudged = out.filter((o) => o.expected === '?')
console.log(`cells: ${out.length}, judged: ${out.length - unjudged.length}, mismatches: ${bad.length}, recorded only: ${unjudged.length}`)
for (const b of bad) console.log(`MISMATCH ${b.caller.padEnd(2)} ${b.route.padEnd(48)} expected ${b.expected} got ${b.actual} (status ${b.status}, ends at ${b.final}, h1 ${JSON.stringify(b.h1)})`)
const leaks = out.filter((o) => o.leaksOtherName)
console.log(`pages showing FP's name to someone else: ${leaks.length}`); for (const l of leaks) console.log(`  ${l.caller} ${l.route} -> ${l.actual}`)
await browser.close()
