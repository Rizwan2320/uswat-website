/**
 * FP-26: every persona signs in, sets up a passkey, opens every link in their menu; the Registrar fallback flow runs end to end.
 * Records HTTP status, console errors and "went wrong" text per page; saves a desktop screenshot of each. Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, SHOTS } = process.env
const NEWPW = 'Another-Long-Pass-Phrase-88'
const results = []
const rec = (id, ok, note) => { results.push({ id, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${note}`) }
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
fs.mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch()
const problems = []

async function person(ip, label) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1280, height: 1000 } })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${label} console: ${m.text().slice(0, 160)} @ ${p.url().replace(ORIGIN, '')}`) })
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 160)} @ ${p.url().replace(ORIGIN, '')}`))
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  return { ctx, p }
}
async function enrol(p, email, password, landing) {
  await p.goto(ORIGIN + '/portal/sign-in')
  await p.getByLabel('Email address').fill(email)
  await p.getByLabel('Password').fill(password)
  await p.getByRole('button', { name: 'Sign in with password' }).click()
  await p.waitForURL('**/portal/enrol', { timeout: 30000 })
  await p.getByRole('button', { name: 'Add a passkey' }).click()
  await p.getByRole('list', { name: 'Save your recovery codes' }).waitFor({ timeout: 60000 })
  await p.getByLabel('I have saved these codes').check()
  await p.getByRole('button', { name: 'Continue to the portal' }).click()
  await p.waitForURL(landing, { timeout: 30000 })
}
async function visit(p, who, path, expect) {
  const res = await p.goto(ORIGIN + path)
  await p.waitForLoadState('networkidle').catch(() => {})
  const status = res?.status() ?? 0
  const text = await p.locator('body').innerText()
  const wrong = /went wrong|something went|server error|application error/i.test(text)
  const name = `${who}${path.replace(/\//g, '-')}`.replace(/-+$/, '')
  await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true })
  const ok = status < 500 && !wrong && (expect === undefined || status === expect)
  rec(`${who} ${path}`, ok, `HTTP ${status}${wrong ? ' + error text' : ''}${expect ? ` (expected ${expect})` : ''}`)
}
await fetch(ORIGIN + '/portal/sign-in')
const COMMON = ['/portal', '/portal/profile', '/portal/publications', '/portal/courses', '/portal/cv', '/portal/delegation', '/portal/notifications', '/portal/security']

const faculty = await person('203.0.113.171', 'faculty')
await enrol(faculty.p, 'demo.faculty.physics@example.invalid', PASSWORD, '**/portal')
for (const path of COMMON) await visit(faculty.p, 'faculty', path, 200)
for (const path of ['/portal/registrar', '/portal/registrar/departments', '/portal/registrar/invite', '/portal/department']) await visit(faculty.p, 'faculty', path, 404)

const head = await person('203.0.113.172', 'head')
await enrol(head.p, 'demo.head.physics@example.invalid', PASSWORD, '**/portal')
for (const path of [...COMMON, '/portal/review', '/portal/activate', '/portal/department']) await visit(head.p, 'head', path, 200)
for (const path of ['/portal/registrar', '/portal/registrar/departments']) await visit(head.p, 'head', path, 404)
await head.p.goto(ORIGIN + '/portal/department')
const dept = await head.p.getByTestId('department-people').innerText()
rec('head sees only Physics people', dept.includes('Dr Faculty Physics') && dept.includes('Dr Head Physics') && !dept.includes('Botany') && !dept.includes('Chemistry'), dept.replace(/\s+/g, ' ').slice(0, 140))

const reg = await person('203.0.113.173', 'registrar')
const r = reg.p
await enrol(r, 'fp22.reg@example.invalid', PASSWORD, '**/portal')
for (const path of [...COMMON, '/portal/registrar', '/portal/registrar/departments', '/portal/registrar/departments/physics', '/portal/registrar/departments/botany', '/portal/registrar/invite', '/portal/activate']) await visit(r, 'registrar', path, 200)
await visit(r, 'registrar', '/portal/registrar/departments/no-such', 404)

// Fallback flow: Botany has a faculty member but no head.
await r.goto(ORIGIN + '/portal/registrar/departments')
rec('Botany has no head, Physics and Chemistry do', (await r.locator('[data-key=botany]').getByTestId('department-nohead').count()) === 1 && (await r.locator('[data-key=physics]').getByTestId('department-nohead').count()) === 0 && (await r.locator('[data-key=chemistry]').getByTestId('department-nohead').count()) === 0, 'head column')
await r.goto(ORIGIN + '/portal/registrar/invite')
await r.getByTestId('invite-name').fill('Dr New Botany')
await r.getByTestId('invite-email').fill('new.botany@example.invalid')
await r.getByTestId('invite-department').selectOption('Botany')
await r.getByTestId('invite-recordRef').fill('sample-person-05')
await r.getByTestId('invite-submit').click()
await r.getByTestId('invite-result').waitFor({ timeout: 30000 })
const link = (await r.getByTestId('invite-text').innerText()).match(/https?:\/\/\S+\/portal\/claim\/\S+/)?.[0]
rec('invite into Botany warns there is no head and shows the link (demo mailer)', !!link && (await r.getByTestId('invite-nohead').count()) === 1, 'notice + link')
await r.screenshot({ path: `${SHOTS}/registrar-invite-result.png`, fullPage: true })
const nb = await person('203.0.113.174', 'newbotany')
await nb.p.goto(link)
await nb.p.getByLabel('Choose a password').fill(NEWPW)
await nb.p.getByLabel('Type it again').fill(NEWPW)
await nb.p.getByTestId('claim-submit').click()
await nb.p.waitForURL('**/portal/sign-in?reason=claimed', { timeout: 30000 })
await enrol(nb.p, 'new.botany@example.invalid', NEWPW, '**/portal/pending')
await visit(nb.p, 'newbotany', '/portal/pending', 200)
await r.goto(ORIGIN + '/portal/activate')
const li = r.locator('[data-testid=pending-list] li').filter({ hasText: 'Dr New Botany' })
rec('Registrar sees the new Botany person tagged as fallback', (await li.count()) === 1 && (await li.getByTestId('fallback-tag').count()) === 1, 'listed with tag')
await head.p.goto(ORIGIN + '/portal/activate')
rec('the Physics head does not see the Botany person', (await head.p.locator('[data-testid=pending-list] li').filter({ hasText: 'Dr New Botany' }).count()) === 0, 'not listed')
await li.getByTestId('activate').click()
await r.waitForURL('**/portal/activate?decided=activated', { timeout: 30000 })
await nb.p.goto(ORIGIN + '/portal/profile'); await nb.p.waitForLoadState('networkidle')
rec('the new Botany person is let in', new URL(nb.p.url()).pathname === '/portal/profile', nb.p.url().replace(ORIGIN, ''))
await visit(nb.p, 'newbotany', '/portal/profile', 200)

// Registrar makes the Botany faculty member head; Botany now has a head.
await r.goto(ORIGIN + '/portal/registrar/departments/botany')
const fb = r.getByTestId('department-person').filter({ hasText: 'Dr Faculty Botany' })
await fb.getByTestId('head-make').click()
await fb.getByTestId('person-roles').filter({ hasText: 'Head of department' }).waitFor({ timeout: 30000 })
await r.goto(ORIGIN + '/portal/registrar/departments')
rec('Botany now shows its head', (await r.locator('[data-key=botany]').innerText()).includes('Dr Faculty Botany'), 'head listed')

// Phone width, every role's home.
for (const [who, pg] of [['faculty', faculty.p], ['head', head.p], ['registrar', r]]) {
  await pg.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/portal', '/portal/profile']) {
    await pg.goto(ORIGIN + path); await pg.waitForLoadState('networkidle').catch(() => {})
    const wide = await pg.evaluate(() => {
      const W = document.documentElement.clientWidth
      return [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > W + 1).slice(0, 5).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)}[${e.getAttribute('data-testid') ?? ''}] ${Math.round(e.getBoundingClientRect().right)}px`)
    })
    rec(`${who} ${path} at phone width has no sideways scroll`, !(await pg.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)), wide.length ? `wider than the screen: ${wide.join('; ')}` : '390 px')
  }
  await pg.goto(ORIGIN + '/portal'); await pg.screenshot({ path: `${SHOTS}/${who}-home-phone.png`, fullPage: true })
}
rec('no browser console errors or page errors anywhere', problems.length === 0, problems.length ? problems.slice(0, 6).join(' | ') : 'none')
fs.writeFileSync(OUT, JSON.stringify({ results, problems }, null, 2))
console.log(`${results.filter((x) => x.ok).length} of ${results.length} passed`)
await browser.close()
