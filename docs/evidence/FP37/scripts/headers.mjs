/**
 * FP-37 slice 5 (headers and error bodies; derived from speed.mjs). Signs in Sample faculty on a production build and records what the
 * portal sends: response headers of pages and the auth API, and the body of a few error answers. Env: ORIGIN, PASSWORD, PDB, OUT, COOKIES.
 * Earlier header of speed.mjs, for reference: FP-37 slice 4, speed: signs in the Sample faculty, head and Registrar on a production build, then measures time to first byte
 * (response headers received) of signed-in pages with plain HTTP requests carrying the person's own cookie: one cold request, then
 * 30 in a row. Writes the cookies to COOKIES (outside the repository, scratch sessions) so Lighthouse can open the same pages.
 * Numbers are indicative: one machine, no network, scratch database. Env: ORIGIN, PASSWORD, PDB, OUT, COOKIES.
 * (derived from FP-31's walker)
 * FP-31: accessibility pass over every portal page. axe-core (WCAG 2.0/2.1 A and AA, plus best practice) in a real browser on a production
 * build with the seeded Sample data, as the role that can open each page, at 1366 and 390 px; reflow at 320 px; Tab order and focus rings
 * on the main flows. Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, AXE (path to axe.min.js), TAG (label for the output file).
 * axe-core is installed outside the repository. A person with a screen reader has not done this.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, COOKIES } = process.env
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const browser = await chromium.launch()
const out = { pages: [], errors: [], notRun: [] }
const problems = []

async function person(ip, label) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1366, height: 768 } })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 200)} @ ${p.url().replace(ORIGIN, '')}`))
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  return p
}
async function enrol(p, email) {
  await p.goto(ORIGIN + '/portal/sign-in')
  await p.getByLabel('Email address').fill(email)
  await p.getByLabel('Password').fill(PASSWORD)
  await p.getByRole('button', { name: 'Sign in with password' }).click()
  await p.waitForURL('**/portal/enrol', { timeout: 30000 })
  await p.getByRole('button', { name: 'Add a passkey' }).click()
  await p.getByRole('list', { name: 'Save your recovery codes' }).waitFor({ timeout: 60000 })
  await p.getByLabel('I have saved these codes').check()
  await p.getByRole('button', { name: 'Continue to the portal' }).click()
  await p.waitForURL('**/portal', { timeout: 30000 })
}

async function settle(p) { await p.waitForLoadState('load').catch(() => {}); await new Promise((r) => setTimeout(r, 900)) }
const fac = await person('203.0.113.242', 'faculty')
const hed = await person('203.0.113.243', 'head')
const reg = await person('203.0.113.244', 'registrar')
await enrol(fac, 'judge.faculty.physics@example.invalid')
await enrol(hed, 'judge.head.physics@example.invalid')
await enrol(reg, 'judge.registrar@example.invalid')
sql(`update identity.session_assurance set "verifiedAt" = now()`)
const draftId = sql(`select id from identity.article where title = 'Sample: a first draft about spring water'`)
const cookieOf = async (p) => { const c = (await p.context().cookies()).find((k) => k.name === '__Host-portal.session_token'); return c ? `${c.name}=${c.value}` : null }
const ck = { faculty: await cookieOf(fac), head: await cookieOf(hed), registrar: await cookieOf(reg) }
if (COOKIES) { fs.mkdirSync(COOKIES.replace(/\/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(COOKIES, JSON.stringify(ck)) }

const cookie = ck.faculty
const H = (cookie) => ({ 'x-real-ip': '203.0.113.252', ...(cookie ? { Cookie: cookie } : {}) })
const want = ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'cache-control', 'x-powered-by', 'server', 'access-control-allow-origin', 'cross-origin-opener-policy', 'cross-origin-resource-policy', 'vary', 'content-type', 'set-cookie']
async function look(name, path, opts = {}, withCookie = false) {
  const r = await fetch(ORIGIN + path, { redirect: 'manual', ...opts, headers: { ...H(withCookie ? cookie : null), ...(opts.headers || {}) } })
  const text = await r.text()
  const h = {}; for (const k of want) { const v = r.headers.get(k); if (v) h[k] = k === 'set-cookie' ? v.replace(/=[^;]*/, '=<value>') : v }
  return { name, path, status: r.status, headers: h, body: text.slice(0, 400), bodyLength: text.length }
}
for (const [n, pth, auth] of [['sign-in page', '/portal/sign-in', false], ['home (signed in)', '/portal', true], ['publications', '/portal/publications', true], ['security', '/portal/security', true], ['article editor', `/portal/articles/${draftId}`, true], ['home (visitor, redirect)', '/portal', false]]) {
  const r = await look(n, pth, {}, auth); out.pages.push({ ...r, body: undefined }); console.log(n.padEnd(26), r.status, Object.keys(r.headers).join(','))
}
const errs = [
  ['get-session (signed in)', '/portal-api/auth/get-session', {}, true],
  ['get-session (visitor)', '/portal-api/auth/get-session', {}, false],
  ['unknown auth endpoint', '/portal-api/auth/does-not-exist', {}, false],
  ['bad JSON to sign-in', '/portal-api/auth/sign-in/email', { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN }, body: '{not json' }, false],
  ['missing article id (signed in)', '/portal/articles/00000000-0000-0000-0000-000000000000', {}, true],
  ['non-uuid article id (signed in)', '/portal/articles/not-a-uuid', {}, true],
  ['unknown portal page', '/portal/no-such-page', {}, true],
  ['bad server-action id', '/portal/publications', { method: 'POST', headers: { 'next-action': 'deadbeef00', origin: ORIGIN, 'content-type': 'text/plain;charset=UTF-8' }, body: '[]' }, true],
  ['NUL in query', '/portal/sign-in?x=%00', {}, false],
]
for (const [n, pth, o, auth] of errs) { const r = await look(n, pth, o, auth); out.errors.push(r); console.log(n.padEnd(34), r.status, r.bodyLength, 'B', JSON.stringify(r.body.slice(0, 90))) }
// does any error body carry a stack, a SQL fragment, a path or a secret?
const bad = /\bat\s+\S+\s+\(|node_modules|\/home\/|\.ts:\d+|select\s+.+\s+from|insert\s+into|password|secret|ECONNREFUSED|postgres/i
out.leaks = out.errors.filter((e) => bad.test(e.body)).map((e) => ({ name: e.name, match: (e.body.match(bad) || [])[0] }))
console.log('leaks:', JSON.stringify(out.leaks))
out.notRun.push('HSTS and TLS settings: the build runs on http://localhost, so they belong to the real host', 'response headers of the live site (the sandbox cannot reach it)')
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(out, null, 2))
await browser.close()
