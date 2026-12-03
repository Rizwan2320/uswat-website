/** FP-33 step 1: map the portal. For every route and every role: where do you end up, status, h1, console errors, and the controls on the page. Env: ORIGIN, PASSWORD, PDB, OUT. */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT } = process.env
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const browser = await chromium.launch()
const ROLES = { faculty: 'judge.faculty.physics', head: 'judge.head.physics', botanyFaculty: 'judge.faculty.botany', registrar: 'judge.registrar' }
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
const art = sql(`select id from identity.article where title like 'Sample: Rainfall%'`)
const uid = sql(`select id from identity."user" where email = 'judge.faculty.physics@example.invalid'`)
const dept = sql(`select coalesce((select key from identity.department limit 1),'') `).replace(/\s/g, '') || 'physics'
const routes = ['/portal', '/portal/sign-in', '/portal/enrol', '/portal/recover', '/portal/pending', '/portal/activate', '/portal/profile', '/portal/publications', '/portal/courses', '/portal/cv', '/portal/delegation', '/portal/notifications', '/portal/security', '/portal/review', '/portal/department', '/portal/department/review', '/portal/articles', '/portal/articles/review', `/portal/articles/${art}`, `/portal/articles/${art}/history`, `/portal/articles/review/${art}`, '/portal/registrar', '/portal/registrar/invite', '/portal/registrar/departments', `/portal/registrar/departments/${dept}`, `/portal/registrar/${uid}`, '/portal/claim/not-a-real-token', '/portal-api/health', '/portal/nothing-here']
const people = { visitor: await browser.newContext().then((c) => c.newPage()) }
let n = 150
for (const [role, who] of Object.entries(ROLES)) { people[role] = await person(`203.0.113.${n++}`); await enrol(people[role], `${who}@example.invalid`) }
const out = []
for (const [role, p] of Object.entries(people)) {
  const errs = []
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)) })
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)))
  for (const r of routes) {
    errs.length = 0
    let status = null, final = null, h1 = null, controls = null
    try {
      const resp = await p.goto(ORIGIN + r, { waitUntil: 'load' }); status = resp?.status(); await new Promise((x) => setTimeout(x, 700))
      final = new URL(p.url()).pathname + new URL(p.url()).search
      h1 = await p.locator('h1').first().innerText({ timeout: 1500 }).catch(() => null)
      controls = await p.evaluate(() => ({
        testids: [...new Set([...document.querySelectorAll('main [data-testid]')].map((e) => e.dataset.testid))].slice(0, 40),
        buttons: [...document.querySelectorAll('main button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40)).filter(Boolean).slice(0, 25),
        links: [...document.querySelectorAll('main a')].map((a) => (a.innerText || '').trim().slice(0, 40)).filter(Boolean).slice(0, 25),
        fields: [...document.querySelectorAll('main input, main textarea, main select')].map((i) => (i.getAttribute('aria-label') || i.name || i.id || i.type)).slice(0, 25),
      }))
    } catch (e) { final = 'ERROR ' + String(e).slice(0, 100) }
    out.push({ role, route: r.replace(art, ':article').replace(uid, ':user').replace(dept, ':dept'), status, final: final?.replace(art, ':article').replace(uid, ':user'), h1, errors: [...errs], controls })
  }
}
fs.writeFileSync(OUT, JSON.stringify(out, null, 2))
for (const r of routes.map((x) => x.replace(art, ':article').replace(uid, ':user').replace(dept, ':dept'))) console.log(r.padEnd(44), Object.keys(people).map((k) => { const x = out.find((o) => o.role === k && o.route === r); return `${k.slice(0, 3)}:${x.status}${x.final && x.final !== r.replace(':article', art) ? '>' + x.final.replace(art, ':a').replace(uid, ':u').slice(0, 24) : ''}${x.errors.length ? '!' + x.errors.length : ''}` }).join(' '))
await browser.close()
