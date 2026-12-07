/**
 * FP-37 slice 4, speed: signs in the Sample faculty, head and Registrar on a production build, then measures time to first byte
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
const out = { ttfb: [], notRun: [] }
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
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)] }
const pages = [
  ['visitor', null, '/portal/sign-in', 'sign-in'],
  ['faculty', 'faculty', '/portal', 'home'], ['faculty', 'faculty', '/portal/profile', 'profile'], ['faculty', 'faculty', '/portal/publications', 'publications'],
  ['faculty', 'faculty', '/portal/courses', 'courses'], ['faculty', 'faculty', '/portal/articles', 'articles list'], [`faculty`, 'faculty', `/portal/articles/${draftId}`, 'article editor'],
  ['faculty', 'faculty', '/portal/security', 'security'], ['faculty', 'faculty', '/portal/delegation', 'delegation'], ['faculty', 'faculty', '/portal/notifications', 'notifications'],
  ['head', 'head', '/portal/department', 'my department'], ['head', 'head', '/portal/department/review', 'access review'],
  ['registrar', 'registrar', '/portal/registrar', 'registrar'], ['registrar', 'registrar', '/portal/registrar/departments', 'departments'],
]
async function once(path, cookie) {
  const t0 = performance.now()
  const r = await fetch(ORIGIN + path, { headers: cookie ? { Cookie: cookie, 'x-real-ip': '203.0.113.250' } : { 'x-real-ip': '203.0.113.250' }, redirect: 'manual' })
  const first = performance.now() - t0
  const body = await r.arrayBuffer()
  return { status: r.status, first, total: performance.now() - t0, bytes: body.byteLength, loc: r.headers.get('location') }
}
for (const [who, key, path, name] of pages) {
  const cookie = key ? ck[key] : null
  const cold = await once(path, cookie)
  const warm = []; let status = cold.status, bytes = cold.bytes
  for (let i = 0; i < 30; i++) { const r = await once(path, cookie); warm.push(r); status = r.status; bytes = r.bytes }
  const f = warm.map((w) => w.first), tt = warm.map((w) => w.total)
  const row = { who, page: name, path, status, bytes, coldMs: Math.round(cold.first), warmMedianMs: Math.round(pct(f, 0.5)), warmP95Ms: Math.round(pct(f, 0.95)), warmMaxMs: Math.round(Math.max(...f)), totalMedianMs: Math.round(pct(tt, 0.5)) }
  out.ttfb.push(row)
  console.log(`${who.padEnd(9)} ${name.padEnd(18)} ${status} ${String(bytes).padStart(7)} B  cold ${String(row.coldMs).padStart(5)} ms  warm median ${String(row.warmMedianMs).padStart(4)}  p95 ${String(row.warmP95Ms).padStart(4)}  max ${String(row.warmMaxMs).padStart(4)}  (to last byte, median ${row.totalMedianMs})`)
}
out.notRun.push('k6 load run: k6 is not installed on this machine and the brief says only if present')
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(out, null, 2))
await browser.close()
