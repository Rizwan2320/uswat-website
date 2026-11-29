/**
 * FP-24: departments, the Registrar as fallback, assigning a head. One local server, scratch portal database fp20, Sample people,
 * example.invalid. Env: ORIGIN, PASSWORD (Registrar's and the lead's), PDB, OUT, SHOTS.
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
async function person(ip, viewport = { width: 1280, height: 1100 }, withKey = true) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  if (withKey) {
    const cdp = await ctx.newCDPSession(p)
    await cdp.send('WebAuthn.enable')
    await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  }
  return { ctx, p }
}
await fetch(ORIGIN + '/portal/sign-in') // warm

const reg = await person('203.0.113.151')
const r = reg.p
await enrol(r, 'fp22.reg@example.invalid', PASSWORD, '**/portal')

// 1. The department list on the invite screen.
await r.goto(ORIGIN + '/portal/registrar/invite')
await r.getByTestId('invite-form').waitFor()
const opts = await r.getByTestId('invite-department').locator('option').allInnerTexts()
rec('D1 the invite screen offers a choice of 27 listed departments and no free text', opts.length === 28 && (await r.getByTestId('invite-department').evaluate((e) => e.tagName)) === 'SELECT' && opts.includes('Physics') && opts.some((o) => o.includes('Climate Change') && o.includes('Sample')), `${opts.length} options (1 prompt + 27); Sample label on the invented one`)
await r.getByTestId('invite-department').selectOption('Physics')
rec('D2 choosing a department with no head says the Registrar’s office will confirm', (await r.getByTestId('invite-department-nohead').innerText()).includes('no active head'), 'hint shown')
await r.screenshot({ path: `${SHOTS}/01-invite-select.png`, fullPage: true })

async function invite(name, email, record) {
  await r.getByTestId('invite-name').fill(name)
  await r.getByTestId('invite-email').fill(email)
  await r.getByTestId('invite-department').selectOption('Physics')
  await r.getByTestId('invite-recordRef').fill(record)
  await r.getByTestId('invite-submit').click()
  await r.getByTestId('invite-result').waitFor({ timeout: 30000 })
  const text = await r.getByTestId('invite-text').innerText()
  return { text, link: text.match(/https?:\/\/\S+\/portal\/claim\/\S+/)?.[0] }
}
async function claimAndEnrol(ip, link, email) {
  const x = await person(ip)
  await x.p.goto(link)
  await x.p.getByLabel('Choose a password').fill(NEWPW)
  await x.p.getByLabel('Type it again').fill(NEWPW)
  await x.p.getByTestId('claim-submit').click()
  await x.p.waitForURL('**/portal/sign-in?reason=claimed', { timeout: 30000 })
  await enrol(x.p, email, NEWPW, '**/portal/pending')
  return x
}

// 2. Nadia is invited into Physics (no head yet); the Registrar is told.
const a = await invite('Dr Nadia Sample', 'nadia.sample@example.invalid', 'sample-person-03')
rec('D3 after the invitation the Registrar is told this department has no head', (await r.getByTestId('invite-nohead').innerText()).includes('Registrar’s office will confirm'), 'notice shown')
rec('D4 the stored department is the listed name', sql(`select department from identity.invitation where "recordRef"='sample-person-03'`) === 'Physics', 'Physics')
await r.getByTestId('invite-hide').click()
const nadia = await claimAndEnrol('203.0.113.152', a.link, 'nadia.sample@example.invalid')

// 3. The Registrar confirms as fallback.
await r.goto(ORIGIN + '/portal/')
rec('D5 the Registrar’s home shows the confirm tile', (await r.locator('a[href="/portal/activate"]').count()) >= 1, 'tile present')
await r.goto(ORIGIN + '/portal/activate')
const li = r.locator('[data-testid=pending-list] li').filter({ hasText: 'Dr Nadia Sample' })
rec('D6 the Registrar sees Nadia with the department and the fallback tag', (await li.innerText()).includes('Physics') && (await li.getByTestId('fallback-tag').count()) === 1, (await li.innerText()).replace(/\s+/g, ' ').slice(0, 140))
await r.screenshot({ path: `${SHOTS}/02-activate-fallback.png`, fullPage: true })
await li.getByTestId('activate').click()
await r.waitForURL('**/portal/activate?decided=activated', { timeout: 30000 })
rec('D7 the log says the Registrar decided as fallback', sql(`select fallback::text from identity.account_review r join identity."user" u on u.id=r."userId" where u.email='nadia.sample@example.invalid'`) === 'true', 'fallback = true')
await nadia.p.goto(ORIGIN + '/portal/profile'); await nadia.p.waitForLoadState('networkidle')
rec('D8 Nadia is let in', new URL(nadia.p.url()).pathname === '/portal/profile', nadia.p.url().replace(ORIGIN, ''))

// 4. Departments screen: Physics has no head; make the lead the head.
await r.goto(ORIGIN + '/portal/registrar/departments')
const rows = await r.getByTestId('department-row').count()
const row = r.locator('[data-key=physics]')
rec('D9 the Departments screen lists 27 departments and Physics has no active head', rows === 27 && (await row.getByTestId('department-nohead').count()) === 1, `${rows} rows`)
await r.screenshot({ path: `${SHOTS}/03-departments.png`, fullPage: true })
await row.getByRole('link', { name: /Open/ }).click()
await r.getByTestId('department-people').waitFor()
const lead = r.getByTestId('department-person').filter({ hasText: 'Dr Lead Sample' })
await lead.getByTestId('head-make').click()
await lead.getByTestId('person-roles').filter({ hasText: 'Head of department' }).waitFor({ timeout: 30000 })
rec('D10 the Registrar makes the lead head of Physics, and it is logged', sql(`select count(*) from identity.role_change c join identity."user" u on u.id=c."subjectId" where u.email='fp24.lead@example.invalid' and c.role='head' and c.action='granted' and c.department='Physics'`) === '1', 'one role_change row')
await r.screenshot({ path: `${SHOTS}/04-department-detail.png`, fullPage: true })
await r.goto(ORIGIN + '/portal/registrar/departments')
rec('D11 Physics now shows its head', (await r.locator('[data-key=physics]').innerText()).includes('Dr Lead Sample') && (await r.locator('[data-key=physics]').getByTestId('department-nohead').count()) === 0, 'head listed')

// 5. A second person; the head, not the Registrar, confirms.
await r.goto(ORIGIN + '/portal/registrar/invite')
await r.getByTestId('invite-department').selectOption('Physics')
rec('D12 the invite screen no longer warns about Physics', (await r.getByTestId('invite-department-nohead').count()) === 0, 'no hint')
const b = await invite('Dr Omar Sample', 'omar.sample@example.invalid', 'sample-person-04')
rec('D13 no "no head" notice this time', (await r.getByTestId('invite-nohead').count()) === 0, 'no notice')
await r.getByTestId('invite-hide').click()
const omar = await claimAndEnrol('203.0.113.153', b.link, 'omar.sample@example.invalid')
await r.goto(ORIGIN + '/portal/activate')
rec('D14 the Registrar no longer sees Omar, because Physics has a head', (await r.locator('[data-testid=pending-list] li').filter({ hasText: 'Dr Omar Sample' }).count()) === 0, 'not listed')
const leadCtx = await person('203.0.113.154')
await enrol(leadCtx.p, 'fp24.lead@example.invalid', PASSWORD, '**/portal')
await leadCtx.p.goto(ORIGIN + '/portal/activate')
const lo = leadCtx.p.locator('[data-testid=pending-list] li').filter({ hasText: 'Dr Omar Sample' })
rec('D15 the head sees Omar, with no fallback tag', (await lo.count()) === 1 && (await lo.getByTestId('fallback-tag').count()) === 0, 'listed, plain')
await lo.getByTestId('activate').click()
await leadCtx.p.waitForURL('**/portal/activate?decided=activated', { timeout: 30000 })
rec('D16 the log says the head decided, not the fallback', sql(`select fallback::text from identity.account_review r join identity."user" u on u.id=r."userId" where u.email='omar.sample@example.invalid'`) === 'false', 'fallback = false')

// 6. The head's own department page.
await leadCtx.p.goto(ORIGIN + '/portal/department')
const body = await leadCtx.p.getByTestId('department-people').innerText()
rec('D17 the head’s department page lists Nadia, Omar and themselves, and nobody from another department', body.includes('Dr Nadia Sample') && body.includes('Dr Omar Sample') && body.includes('Dr Lead Sample') && !body.includes('Registrar Sample'), body.replace(/\s+/g, ' ').slice(0, 160))
await leadCtx.p.screenshot({ path: `${SHOTS}/05-head-department.png`, fullPage: true })
const status = await leadCtx.p.goto(ORIGIN + '/portal/registrar/departments')
rec('D18 the head cannot open the Registrar’s Departments screen', status?.status() === 404, `HTTP ${status?.status()}`)

// 7. The person form takes a department from the list.
await r.goto(ORIGIN + '/portal/registrar?q=Nadia')
await r.getByRole('link', { name: /Open: Dr Nadia Sample/ }).click()
await r.getByTestId('registrar-form').waitFor()
rec('D19 the person form shows the department as a list', (await r.getByTestId('department').evaluate((e) => e.tagName)) === 'SELECT' && (await r.getByTestId('department').inputValue()) === 'Physics', 'select, current Physics')

// 8. Phone width.
await r.setViewportSize({ width: 390, height: 844 })
for (const path of ['/portal/registrar/departments', '/portal/registrar/departments/physics', '/portal/registrar/invite']) {
  await r.goto(ORIGIN + path); await r.waitForLoadState('networkidle')
  rec(`D20 phone width: ${path} does not scroll sideways`, !(await r.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)), 'scrollWidth <= clientWidth at 390 px')
}
await r.goto(ORIGIN + '/portal/registrar/departments'); await r.screenshot({ path: `${SHOTS}/06-departments-phone.png`, fullPage: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
console.log(`${results.filter((x) => x.ok).length} of ${results.length} passed`)
await browser.close()
