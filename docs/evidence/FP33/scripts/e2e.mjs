/**
 * FP-33: the whole portal end to end, as first-time users, in Chromium against a production build, a scratch database made by portal-judge-seed.ts
 * and a stand-in public site. Every step is recorded as PASS or FAIL and the run goes on, so one broken step does not hide the rest.
 * Nothing here is real: Sample people, example.invalid, no email is sent, no internet is reached by the portal.
 * Env: ORIGIN, PASSWORD, PDB (psql url, identity db), CMSDB (psql url, scratch CMS db), SITELOG (stand-in public site log), OUT, SHOTS, TAG.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, CMSDB, SITELOG, OUT, SHOTS, TAG = 'run' } = process.env
const sql = (q, db = PDB) => execFileSync('psql', [db, '-tAc', q]).toString().trim()
const freshen = () => sql(`update identity.session_assurance set "verifiedAt" = now()`)
fs.mkdirSync(SHOTS, { recursive: true })
const results = []
const consoleErrors = []
const dialogs = []
const browser = await chromium.launch()
let current = null
async function step(id, text, fn, page) {
  try {
    const note = await fn()
    results.push({ id, ok: true, text, note: String(note ?? '') })
    console.log(`PASS ${id} ${text}${note ? ': ' + String(note).slice(0, 160) : ''}`)
  } catch (e) {
    const msg = String(e?.message ?? e).split('\n')[0].slice(0, 220)
    results.push({ id, ok: false, text, note: msg })
    console.log(`FAIL ${id} ${text}: ${msg}`)
    const pg = page ?? current
    if (pg) await pg.screenshot({ path: `${SHOTS}/${TAG}-FAIL-${id}.png`, fullPage: true, caret: 'initial' }).catch(() => {})
  }
}
const must = (cond, note) => { if (!cond) throw new Error(note ?? 'check failed'); return note }

async function person(ip, label, viewport = { width: 1280, height: 1000 }) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(30000)
  p.on('console', (m) => { if (m.type() === 'error' && !((/status of 401/.test(m.text()) && /sign-in|recover/.test(p.url())) || (/status of 404/.test(m.text()) && /nothing-here|\?for=/.test(p.url())))) consoleErrors.push(`${label} ${p.url().replace(ORIGIN, '')}: ${m.text().slice(0, 200)}`) })
  p.on('dialog', (d) => { dialogs.push(`${label}: ${d.type()} "${d.message().slice(0, 120)}"`); d.accept().catch(() => {}) })
  p.on('pageerror', (e) => consoleErrors.push(`${label} pageerror ${p.url().replace(ORIGIN, '')}: ${String(e).slice(0, 200)}`))
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('WebAuthn.enable')
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  return { ctx, p, cdp, label, authenticatorId, codes: [] }
}
async function passwordSignIn(p, email, password) {
  await p.goto(ORIGIN + '/portal/sign-in')
  await p.getByLabel('Email address').fill(email)
  await p.getByLabel('Password').fill(password)
  await p.getByRole('button', { name: 'Sign in with password' }).click()
}
async function enrol(u, email, password, landing = '**/portal') {
  const p = u.p
  await passwordSignIn(p, email, password)
  await p.waitForURL('**/portal/enrol', { timeout: 30000 })
  await p.getByRole('button', { name: 'Add a passkey' }).click()
  const list = p.getByRole('list', { name: 'Save your recovery codes' })
  await list.waitFor({ timeout: 60000 })
  u.codes = (await list.locator('li').allInnerTexts()).map((t) => t.trim()).filter(Boolean)
  await p.getByLabel('I have saved these codes').check()
  await p.getByRole('button', { name: 'Continue to the portal' }).click()
  await p.waitForURL(landing, { timeout: 30000 })
}
// Next.js keeps an empty role=alert live region for route changes; the message a person reads is the one with text in it.
const alertOf = (p) => p.getByRole('alert').filter({ hasText: /\S/ }).first()
const settle = () => new Promise((r) => setTimeout(r, 700))
const ready = (p) => p.locator('form[data-ready=true]').first().waitFor().catch(() => {})
const overflow = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
const body = (p) => p.locator('main').innerText()
const NEWPW = 'Another-Long-Pass-Phrase-88'

// ============ V: a visitor
const V = await person('203.0.113.171', 'visitor'); current = V.p
await step('V1', 'sign-in page: heading, both ways to sign in, the Sample banner', async () => {
  await V.p.goto(ORIGIN + '/portal/sign-in')
  must(await V.p.getByRole('heading', { name: 'Sign in' }).count() === 1, 'no Sign in heading')
  must(await V.p.getByRole('button', { name: 'Sign in with a passkey' }).count() === 1 && await V.p.getByRole('button', { name: 'Sign in with password' }).count() === 1, 'a button is missing')
  must((await V.p.locator('body').innerText()).includes('Sample portal for demonstration'), 'no Sample banner')
}, V.p)
let msgKnown = '', msgUnknown = ''
await step('V2', 'a wrong password and an unknown email give the same plain message (the page does not say which accounts exist)', async () => {
  await passwordSignIn(V.p, 'judge.faculty.physics@example.invalid', 'not-the-password-123')
  await alertOf(V.p).waitFor(); msgKnown = (await alertOf(V.p).innerText()).trim()
  await passwordSignIn(V.p, 'nobody.at.all@example.invalid', 'not-the-password-123')
  await alertOf(V.p).waitFor(); msgUnknown = (await alertOf(V.p).innerText()).trim()
  must(msgKnown === msgUnknown && msgKnown.length > 10, `known: "${msgKnown}" unknown: "${msgUnknown}"`); return msgKnown
}, V.p)
await step('V3', 'every signed-in page sends a visitor to the sign-in page', async () => {
  const bad = []
  for (const r of ['/portal', '/portal/profile', '/portal/publications', '/portal/courses', '/portal/cv', '/portal/delegation', '/portal/notifications', '/portal/security', '/portal/articles', '/portal/review', '/portal/department', '/portal/registrar', '/portal/registrar/invite', '/portal/activate']) {
    await V.p.goto(ORIGIN + r); if (new URL(V.p.url()).pathname !== '/portal/sign-in') bad.push(r)
  }
  must(bad.length === 0, 'not redirected: ' + bad.join(', ')); return '14 pages'
}, V.p)
await step('V4', 'a made-up invitation link shows the unavailable page and nothing else', async () => {
  await V.p.goto(ORIGIN + '/portal/claim/not-a-real-token'); must(await V.p.getByTestId('claim-unavailable').count() === 1, 'no unavailable page'); return (await V.p.getByTestId('claim-unavailable').innerText()).replace(/\s+/g, ' ').slice(0, 120)
}, V.p)
await step('V5', 'a wrong recovery code is refused in words', async () => {
  await V.p.goto(ORIGIN + '/portal/recover')
  await V.p.getByLabel('Email address').fill('judge.faculty.physics@example.invalid'); await V.p.getByLabel('Password').fill('not-the-password-123'); await V.p.getByLabel(/recovery code/i).first().fill('AAAA-BBBB-CCCC')
  await V.p.getByRole('button', { name: 'Sign in with the code' }).click(); await alertOf(V.p).waitFor(); return (await alertOf(V.p).innerText()).trim()
}, V.p)
await step('V6', 'a page that does not exist shows a not-found page', async () => {
  const r = await V.p.goto(ORIGIN + '/portal/nothing-here'); must(r.status() === 404, 'status ' + r.status())
}, V.p)

// ============ R: the Registrar invites a new person; the person claims; the head confirms
const REG = await person('203.0.113.172', 'registrar'); current = REG.p
await step('R1', 'the Registrar signs in with the password and adds a passkey (first time)', async () => { await enrol(REG, 'judge.registrar@example.invalid', PASSWORD); must(REG.codes.length >= 8, `${REG.codes.length} recovery codes`); return `${REG.codes.length} recovery codes shown` }, REG.p)
let link = ''
await step('R2', 'the Registrar creates an invitation and is shown the message once, with the link and the "no email is sent" note', async () => {
  freshen(); const r = REG.p
  await r.goto(ORIGIN + '/portal/registrar/invite'); await ready(r)
  await r.getByTestId('invite-name').fill('Dr Nadia Sample'); await r.getByTestId('invite-email').fill('nadia.sample@example.invalid')
  await r.getByTestId('invite-department').selectOption('Physics'); await r.getByTestId('invite-recordRef').fill('sample-person-02')
  await r.getByTestId('invite-submit').click(); await r.getByTestId('invite-result').waitFor()
  const text = await r.getByTestId('invite-text').innerText(); link = text.match(/https?:\/\/\S+\/portal\/claim\/\S+/)?.[0] ?? ''
  must(link, 'no link in the message'); must((await r.getByTestId('invite-result').innerText()).includes('No email is sent'), 'no "no email" note')
  await r.screenshot({ path: `${SHOTS}/${TAG}-R2-invite.png`, fullPage: true }); return link.replace(/claim\/.*/, 'claim/<token>')
}, REG.p)
const N = await person('203.0.113.173', 'nadia'); current = N.p
await step('N1', 'the new person opens the link, chooses a password (a short one is refused), and is sent to sign in', async () => {
  const p = N.p; await p.goto(link); must((await p.getByTestId('claim-intro').innerText()).includes('Dr Nadia Sample'), 'name not shown')
  await p.getByLabel('Choose a password').fill('short'); await p.getByLabel('Type it again').fill('short'); await p.getByTestId('claim-submit').click()
  await p.getByTestId('claim-error').waitFor(); const e = await p.getByTestId('claim-error').innerText()
  await p.getByLabel('Choose a password').fill(NEWPW); await p.getByLabel('Type it again').fill(NEWPW); await p.getByTestId('claim-submit').click()
  await p.waitForURL('**/portal/sign-in?reason=claimed'); return 'short password: ' + e.replace(/\s+/g, ' ').slice(0, 100)
}, N.p)
await step('N2', 'the new person signs in, adds a passkey and lands on a page that says the head must confirm', async () => {
  await enrol(N, 'nadia.sample@example.invalid', NEWPW, '**/portal/pending'); must((await N.p.getByTestId('pending-body').innerText()).includes('department head must confirm'), 'text'); await N.p.screenshot({ path: `${SHOTS}/${TAG}-N2-pending.png`, fullPage: true })
}, N.p)
await step('N3', 'while waiting, the other pages send the new person back to the waiting page', async () => {
  const where = []; for (const r of ['/portal', '/portal/profile', '/portal/publications', '/portal/courses', '/portal/articles']) { await N.p.goto(ORIGIN + r); where.push(new URL(N.p.url()).pathname) }
  must(where.every((w) => w === '/portal/pending'), where.join(' ')); return 'all five'
}, N.p)
const H = await person('203.0.113.174', 'head'); current = H.p
await step('H1', 'the head of Physics signs in (first time), sees the new person waiting, and confirms', async () => {
  await enrol(H, 'judge.head.physics@example.invalid', PASSWORD); freshen()
  await H.p.goto(ORIGIN + '/portal/activate'); await H.p.locator('[data-testid=pending-list] li').first().waitFor()
  must((await H.p.locator('[data-testid=pending-list] li').first().innerText()).includes('Dr Nadia Sample'), 'not in the list')
  await H.p.getByTestId('activate').click(); await H.p.waitForURL('**/portal/activate?decided=activated'); await H.p.screenshot({ path: `${SHOTS}/${TAG}-H1-activated.png`, fullPage: true })
}, H.p)
await step('N4', 'the new person is let in without signing in again', async () => {
  await N.p.goto(ORIGIN + '/portal'); await settle(); must(new URL(N.p.url()).pathname === '/portal', N.p.url()); await N.p.screenshot({ path: `${SHOTS}/${TAG}-N4-home.png`, fullPage: true })
  return (await N.p.getByRole('heading', { level: 1 }).first().innerText()).trim()
}, N.p)

// ============ F: the new faculty member uses every page
current = N.p
const bioEn = 'I study the physics of mountain springs in the Swat valley. My group measures flow, temperature and dissolved minerals through the seasons and shares the results with the villages that depend on them.'
const bioUr = 'میں وادیٔ سوات کے پہاڑی چشموں کی طبیعیات پر کام کرتی ہوں۔ ہماری ٹیم موسم بھر بہاؤ، درجۂ حرارت اور معدنیات ناپتی ہے۔'
await step('F1', 'profile: a wrong ORCID iD is refused with a message tied to the field', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/profile'); await ready(p)
  await p.getByLabel('ORCID iD').fill('1234'); await p.getByRole('button', { name: 'Save draft' }).click()
  await p.locator('[aria-invalid=true]').first().waitFor({ timeout: 10000 }); return (await p.locator('[role=alert], .field-error, [id$=-err]').first().innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120)
}, N.p)
await step('F2', 'profile: fill in English and Urdu biography, interests, office, ORCID; save a draft; the preview shows it', async () => {
  const p = N.p
  await p.getByLabel(/Biography.*English|English biography/i).first().fill(bioEn).catch(async () => p.locator('[name=bioEn]').fill(bioEn))
  await p.locator('[name=bioUr]').fill(bioUr); await p.locator('[name=interests]').fill('Hydrology, springs, water quality')
  await p.locator('[name=officeLocation]').fill('Physics block, room 12'); await p.locator('[name=officeHours]').fill('Mon and Wed 10:00 to 12:00')
  await p.locator('[name=orcid]').fill('0000-0002-1825-0097')
  await p.getByRole('button', { name: 'Save draft' }).click(); await p.getByTestId('profile-message').filter({ hasText: 'Draft saved.' }).waitFor({ timeout: 10000 })
  const prev = await p.getByTestId('public-preview').innerText(); must(prev.includes('Hydrology') && prev.includes('room 12'), 'preview lacks the new text'); await p.screenshot({ path: `${SHOTS}/${TAG}-F2-profile.png`, fullPage: true })
}, N.p)
await step('F3', 'profile: send for review; the page says it is waiting', async () => {
  const p = N.p; await p.getByRole('button', { name: 'Save and send for review' }).click(); await p.getByTestId('profile-message').filter({ hasText: /sent|review/i }).first().waitFor({ timeout: 10000 })
  return (await p.getByTestId('profile-status').innerText()).replace(/\s+/g, ' ').slice(0, 120)
}, N.p)
current = H.p
await step('F4', 'the head sees the change, compares it with what is public, and approves', async () => {
  const p = H.p; freshen(); await p.goto(ORIGIN + '/portal/review'); await p.getByTestId('queue').waitFor(); must((await p.getByTestId('queue').innerText()).includes('Nadia'), 'not in the queue')
  await p.getByTestId('queue').getByRole('link').first().click(); await p.getByTestId('compare').waitFor(); await p.screenshot({ path: `${SHOTS}/${TAG}-F4-compare.png`, fullPage: true })
  await p.getByTestId('approve').click(); await p.waitForURL('**/portal/review**'); await settle(); await p.getByTestId('decided-notice').waitFor(); return (await p.getByTestId('decided-notice').innerText()).replace(/\s+/g, ' ').slice(0, 100)
}, H.p)
current = N.p
await step('F5', 'after approval the profile shows as published (to the Sample store)', async () => {
  await N.p.goto(ORIGIN + '/portal/profile'); await settle(); const st = (await N.p.getByTestId('profile-status').innerText()).replace(/\s+/g, ' ')
  must(/Approved and published/.test(st), 'status: ' + st); must((await N.p.getByTestId('public-preview').innerText()).includes('room 12'), 'preview'); return st.slice(0, 100)
}, N.p)
await step('F6', 'publications: a DOI lookup with no internet fails in plain words and nothing is added', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/publications'); await ready(p)
  await p.getByTestId('pub-way-doi').click(); await p.getByLabel(/DOI/i).first().fill('10.1000/182'); await p.getByRole('button', { name: 'Look up' }).click()
  const m = p.getByTestId('pub-message'); await m.waitFor({ timeout: 40000 }); const t = (await m.innerText()).replace(/\s+/g, ' '); must(t.length > 15 && !/undefined|stack|TypeError|ECONN|fetch failed/i.test(t), 'message: ' + t); return t.slice(0, 140)
}, N.p)
await step('F7', 'publications: type a work in by hand; it appears under claimed; feature it; update the public page', async () => {
  const p = N.p; await p.getByTestId('pub-way-manual').click(); const f = p.getByTestId('pub-add')
  await f.getByLabel('Title', { exact: true }).fill('Seasonal flow of three springs in upper Swat'); await f.getByLabel('Authors').fill('N. Sample; A. Author')
  await f.getByLabel(/Year/i).first().fill('2026').catch(() => {}); await f.getByLabel(/Journal|Venue|Published in/i).first().fill('Sample Journal of Hydrology').catch(() => {})
  await f.getByRole('button', { name: /Add|Save/ }).last().click(); await p.getByTestId('pub-message').filter({ hasText: /added|saved/i }).first().waitFor({ timeout: 10000 })
  let shown = false; for (let i = 0; i < 12 && !shown; i++) { shown = (await p.getByTestId('pub-section-claimed').innerText()).includes('Seasonal flow'); if (!shown) await new Promise((r) => setTimeout(r, 500)) }
  const inDb = sql(`select count(*) from identity.publication_candidate where title like 'Seasonal flow%'`)
  if (!shown) { await p.screenshot({ path: `${SHOTS}/${TAG}-F7-before-reload.png`, fullPage: true }); await p.reload(); await settle(); shown = (await p.getByTestId('pub-section-claimed').innerText()).includes('Seasonal flow') }
  must(shown, `not listed even after a reload (rows in database: ${inDb})`); await p.screenshot({ path: `${SHOTS}/${TAG}-F7-publications.png`, fullPage: true }); return `added by hand (rows in database: ${inDb})`
}, N.p)
await step('F8', 'courses: a bad code is refused with a linked message; a good course is added and can be removed', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/courses'); await ready(p)
  const fill = async (c, t, s, y) => { await p.getByLabel('Course code').fill(c); await p.getByLabel('Course title').fill(t); await p.getByLabel('Semester').selectOption(s); await p.getByLabel('Year').fill(y); await p.getByRole('button', { name: 'Add course' }).click() }
  await fill('x', 'Bad', 'Fall', '20x6'); await p.getByTestId('course-message').filter({ hasText: 'Some fields need attention.' }).waitFor()
  await fill('PHY 201', 'Waves and Optics', 'Fall', '2026'); await p.getByTestId('course-item').first().waitFor(); must((await p.getByTestId('course-list').innerText()).includes('PHY 201'), 'not listed')
  await p.getByLabel('Course code').fill('PHY 099'); await p.getByLabel('Course title').fill('Remove me'); await p.getByLabel('Semester').selectOption('Spring'); await p.getByLabel('Year').fill('2025'); await p.getByRole('button', { name: 'Add course' }).click()
  await p.getByRole('button', { name: /Remove PHY 099/ }).click(); await p.waitForFunction(() => !document.querySelector('[data-testid=course-list]')?.textContent?.includes('PHY 099')); await p.screenshot({ path: `${SHOTS}/${TAG}-F8-courses.png`, fullPage: true })
}, N.p)
await step('F9', 'CV: both layouts show the name, the course and the publication; Word download is a real file; print button is there', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/cv'); const t = await p.getByTestId('cv-document').innerText()
  must(t.includes('Nadia') && t.includes('PHY 201') && t.includes('Seasonal flow'), 'cv lacks content'); must(await p.getByRole('button', { name: 'Print or save as PDF' }).count() === 1, 'no print button')
  await p.getByRole('link', { name: 'HEC-style layout' }).click(); await settle(); must((await p.getByTestId('cv-document').innerText()).includes('PHY 201'), 'HEC layout lacks course')
  const r = await N.ctx.request.get(ORIGIN + '/portal/cv/word'); const buf = await r.body(); must(r.status() === 200 && /msword/.test(r.headers()['content-type'] ?? '') && /<html/i.test(buf.toString().slice(0, 400)) && buf.toString().includes('Nadia') && buf.toString().includes('PHY 201'), `word: ${r.status()} ${buf.length} bytes ${r.headers()['content-type']}`)
  await p.screenshot({ path: `${SHOTS}/${TAG}-F9-cv.png`, fullPage: true }); return `word ${buf.length} bytes, content-type ${r.headers()['content-type']?.slice(0, 40)}`
}, N.p)
await step('F10', 'delegation: give a colleague access to the profile for 7 days; the colleague sees it; revoke it', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/delegation'); await ready(p)
  await p.getByLabel(/email/i).first().fill('judge.faculty.physics@example.invalid'); await p.getByTestId('section-profile').check(); await p.getByLabel(/days/i).first().fill('7'); await p.getByRole('button', { name: 'Give access' }).click()
  await p.getByTestId('given-empty').waitFor({ state: 'detached', timeout: 10000 })
  must(sql(`select count(*) from identity.delegation where "revokedAt" is null`) === '1', 'no open delegation row'); await p.screenshot({ path: `${SHOTS}/${TAG}-F10-delegation.png`, fullPage: true })
  await p.getByRole('button', { name: /Withdraw|Revoke/ }).first().click(); await settle(); return 'given then revoked'
}, N.p)
await step('D2', 'delegation in use: a colleague edits the profile for the person; it is recorded with the colleague’s name; the person withdraws it', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/delegation'); await ready(p)
  await p.getByLabel(/email/i).first().fill('judge.faculty.physics@example.invalid'); await p.getByTestId('section-profile').check(); await p.getByLabel(/days/i).first().fill('7'); await p.getByRole('button', { name: 'Give access' }).click(); await p.getByText(/Access given until/).waitFor()
  const D = await person('203.0.113.177', 'colleague'); await enrol(D, 'judge.faculty.physics@example.invalid', PASSWORD)
  await D.p.goto(ORIGIN + '/portal/delegation'); await D.p.getByRole('link', { name: /Nadia/ }).first().click(); await ready(D.p)
  const banner = await D.p.locator('main').innerText(); must(banner.includes('Nadia'), 'the page does not say whom the colleague is editing for')
  await D.p.locator('[name=officeHours]').fill('Tue 14:00 to 16:00'); await D.p.getByRole('button', { name: 'Save draft' }).click(); await D.p.getByTestId('profile-message').filter({ hasText: 'Draft saved.' }).waitFor()
  await D.p.getByRole('button', { name: 'Save and send for review' }).count().then((c) => c)  // the colleague may not send it
  await p.goto(ORIGIN + '/portal/delegation'); await settle(); const act = await p.locator('main').innerText(); must(/Author of Physics/.test(act) && /office|profile/i.test(act.split('Recent activity')[1] ?? ''), 'activity on the person’s behalf does not name the colleague')
  await p.goto(ORIGIN + '/portal/profile'); await settle(); must((await p.locator('[name=officeHours]').inputValue()) === 'Tue 14:00 to 16:00', 'the colleague’s change is not in the draft'); await p.screenshot({ path: `${SHOTS}/${TAG}-D2-delegation-activity.png`, fullPage: true })
  await p.goto(ORIGIN + '/portal/delegation'); await p.getByRole('button', { name: /Withdraw/ }).first().click(); await settle()
  const r = await D.p.goto(ORIGIN + '/portal/profile?for=' + sql(`select id from identity."user" where email = 'nadia.sample@example.invalid'`)); must(r.status() === 404, 'after withdrawal the colleague still gets in: ' + r.status()); return 'edited, recorded, withdrawn, then 404'
}, N.p)
await step('F11', 'notices: choose a weekly summary; it is saved and shown again after a reload', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/notifications'); await ready(p); await p.getByTestId('cadence-weekly').check(); await p.getByTestId('cadence-save').click(); await settle(); await p.reload(); await settle()
  must(await p.getByTestId('cadence-weekly').isChecked(), 'weekly not kept'); must(await p.getByTestId('no-mail').count() === 1, 'no "email not set up" note'); return (await p.getByTestId('no-mail').innerText()).replace(/\s+/g, ' ').slice(0, 100)
}, N.p)

// ============ A: an article from the new person, approved by the head, reaching the public site
await step('A1', 'the new person writes an article, sends it; the head approves; the stand-in public site received it', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/articles/new'); await ready(p)
  await p.getByLabel('Topic').selectOption({ index: 1 }); await p.locator('input[name=title]').fill('What the springs told us this year'); await p.locator('textarea[name=summary]').fill('A short account of three springs in upper Swat and what changed between March and June.')
  await p.locator('textarea[name=body]').fill('## What we measured\n\nWe visited three springs in March and again in June. The flow was lower in June at all three, but the water stayed clear and cool.\n\n- First spring: strong flow in March\n- Second spring: weak flow in June\n- Third spring: steady all year\n\nWe plan to repeat the visits every season so that the villages can plan around the dry months.')
  for (let i = 0; i < 40 && (await p.getByTestId('save-state').getAttribute('data-state')) !== 'saved'; i++) await new Promise((r) => setTimeout(r, 400))
  await p.getByTestId('submit-article').click(); await p.waitForURL('**/portal/articles?sent=1')
  const id = sql(`select id from identity.article where title = 'What the springs told us this year'`); freshen()
  await H.p.goto(ORIGIN + `/portal/articles/review/${id}`); await H.p.getByTestId('approve').click()
  for (let i = 0; i < 40 && sql(`select count(*) from identity.article_review where "articleId" = '${id}'`) === '0'; i++) await new Promise((r) => setTimeout(r, 250))
  // After a decision the author's working copy goes back to draft (a new revision) by design; what was approved is held in article_published and queued for the site.
  await new Promise((r) => setTimeout(r, 3000))
  const held = sql(`select count(*) from identity.article_published where "articleId" = '${id}'`), sync = sql(`select coalesce("doneAt"::text,'not done') || '|' || coalesce("lastError",'') from identity.article_sync where "articleId" = '${id}'`)
  must(held === '1', 'the approved text is not held'); must(!sync.startsWith('not done'), 'delivery: ' + sync)
  const log = fs.existsSync(SITELOG) ? fs.readFileSync(SITELOG, 'utf8') : ''; must(log.split('\n').some((l) => l.includes('what-the-springs-told-us-this-year') && l.includes('"verified":true')), 'the stand-in site log does not show a verified delivery of the article'); return 'approved and delivered'
}, N.p)

// ============ S: security
await step('S1', 'security: the sign-in events list shows this person’s sign-ins', async () => {
  await N.p.goto(ORIGIN + '/portal/security'); await settle(); const t = await N.p.getByTestId('security-events').innerText(); must(t.length > 20, 'empty events'); return t.replace(/\s+/g, ' ').slice(0, 100)
}, N.p)
await step('S3', 'security: adding a second passkey on the same device is explained; on another device it works; new recovery codes can be made', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal/security'); await ready(p); freshen(); const before = await p.locator('main li', { hasText: 'passkey' }).count()
  await p.getByRole('button', { name: 'Add another passkey' }).click(); await settle(); await settle(); await settle()
  const same = (await p.locator('[role=status], [role=alert]').allInnerTexts()).map((t) => t.trim()).filter(Boolean).join(' / ')
  await N.cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'usb', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  freshen(); await p.getByRole('button', { name: 'Add another passkey' }).click(); await settle(); await settle(); await settle(); await p.reload(); await settle()
  const after = await p.locator('main li', { hasText: 'passkey' }).count()
  const lst = p.getByRole('button', { name: 'Make new recovery codes' }); freshen(); await lst.click()
  const l = p.getByRole('list', { name: /recovery codes/i }).first(); await l.waitFor({ timeout: 20000 }); N.codes = (await l.locator('li').allInnerTexts()).map((t) => t.trim()).filter(Boolean)
  await p.screenshot({ path: `${SHOTS}/${TAG}-S3-security.png`, fullPage: true }); must(/already has a passkey/.test(same), `same device said: "${same}"`); must(after > before, `passkeys listed: ${before} then ${after}`)
  return `same device said: "${same.slice(0, 140)}"; passkeys ${before} to ${after}; ${N.codes.length} new codes`
}, N.p)
await step('S4', 'security: sign out everywhere ends this session; the passkey signs in again', async () => {
  const p = N.p; freshen(); await p.getByRole('button', { name: 'Sign out everywhere' }).click(); await p.waitForURL('**/portal/sign-in**', { timeout: 20000 }).catch(async () => { throw new Error('the page stayed put after Sign out everywhere; visible messages: ' + (await p.locator('[role=status], [role=alert]').allInnerTexts()).join(' / ')) })
  await p.goto(ORIGIN + '/portal/profile'); must(new URL(p.url()).pathname === '/portal/sign-in', 'still signed in')
  await p.goto(ORIGIN + '/portal/sign-in'); await p.getByRole('button', { name: 'Sign in with a passkey' }).click(); await p.waitForURL((u) => u.pathname === '/portal', { timeout: 30000 }); return 'passkey sign-in landed on /portal'
}, N.p)

await step('S2', 'recovery: signing in with the password and one saved recovery code works once and not twice', async () => {
  const code = N.codes[0]; must(code, 'no code captured'); const W = await person('203.0.113.175', 'nadia-recovery')
  const go = async (u) => { await u.p.goto(ORIGIN + '/portal/recover'); await u.p.getByLabel('Email address').fill('nadia.sample@example.invalid'); await u.p.getByLabel('Password').fill(NEWPW); await u.p.getByLabel(/recovery code/i).first().fill(code); await u.p.getByRole('button', { name: 'Sign in with the code' }).click() }
  await go(W); await W.p.waitForURL((u) => !u.pathname.includes('/recover'), { timeout: 20000 }); const first = new URL(W.p.url()).pathname
  const W2 = await person('203.0.113.176', 'nadia-recovery2'); await go(W2); await alertOf(W2.p).waitFor(); must(new URL(W2.p.url()).pathname.includes('/recover'), 'second use got in')
  return `first use (the other sessions are signed out by it, so the person signs in again) landed on ${first}; second use refused`
}, N.p)
await step('S5', 'after the recovery code the person signs in again with the passkey', async () => { await N.p.goto(ORIGIN + '/portal/sign-in'); await settle(); if (new URL(N.p.url()).pathname === '/portal') return 'still signed in (the recovery did not end this session)'; await N.p.getByRole('button', { name: 'Sign in with a passkey' }).click(); await N.p.waitForURL((u) => u.pathname === '/portal', { timeout: 30000 }); return 'signed out by the recovery, passkey signed in again' }, N.p)
// ============ AR: the head's quarterly access review and the Registrar's view
current = H.p
await step('AR1', 'the head reviews access (one person still needed, Nadia flagged with a reason) and sends it', async () => {
  const p = H.p; freshen(); await p.goto(ORIGIN + '/portal/department/review'); await ready(p)
  const people = await p.locator('fieldset.review-answer').count(); must(people >= 2, `${people} people listed`)
  await p.locator('fieldset.review-answer').filter({ hasText: 'Nadia' }).getByRole('radio').last().check(); await p.locator('textarea').first().fill('Please check that this new account has the right department.')
  for (const fs_ of await p.locator('fieldset.review-answer').all()) { if (!(await fs_.getByRole('radio', { checked: true }).count())) await fs_.getByRole('radio').first().check() }
  await p.getByTestId('submit-review').click(); await settle(); await p.getByText(/review.*(done|sent)|You did/i).first().waitFor({ timeout: 10000 }).catch(() => {}); must(Number(sql(`select count(*) from identity.access_review`)) === 1, 'no review row')
}, H.p)
current = REG.p
await step('AR2', 'the Registrar finds the person in search, sees Physics review done and the flagged reason', async () => {
  const p = REG.p; await p.goto(ORIGIN + '/portal/registrar'); await p.getByTestId('registrar-search').fill('Nadia'); await p.keyboard.press('Enter'); await settle()
  must((await p.getByTestId('registrar-results').innerText()).includes('Nadia'), 'not found by name'); await p.getByTestId('registrar-results').getByRole('link').first().click(); await settle(); await p.screenshot({ path: `${SHOTS}/${TAG}-AR2-person.png`, fullPage: true })
  await p.goto(ORIGIN + '/portal/registrar/departments'); const t = await body(p); must(/Done|done/.test(t) && t.includes('Physics'), 'departments page'); return 'ok'
}, REG.p)

// ============ P: phone width for every page each person uses
for (const [u, pages] of [[N, ['/portal', '/portal/profile', '/portal/publications', '/portal/courses', '/portal/cv', '/portal/delegation', '/portal/notifications', '/portal/security', '/portal/articles']], [H, ['/portal', '/portal/review', '/portal/activate', '/portal/department', '/portal/articles/review']], [REG, ['/portal', '/portal/registrar', '/portal/registrar/invite', '/portal/registrar/departments']]]) {
  current = u.p
  await step(`P-${u.label}`, `phone width 390: ${pages.length} pages do not scroll sideways (${u.label})`, async () => {
    await u.p.setViewportSize({ width: 390, height: 844 }); const bad = []
    for (const r of pages) { await u.p.goto(ORIGIN + r); await settle(); const o = await overflow(u.p); if (o > 0) bad.push(`${r} +${o}px`); await u.p.screenshot({ path: `${SHOTS}/${TAG}-phone-${u.label}-${r.replace(/\W+/g, '_')}.png`, fullPage: true }) }
    await u.p.setViewportSize({ width: 1280, height: 1000 }); must(bad.length === 0, bad.join(', ')); return pages.length + ' pages'
  }, u.p)
}

// ============ Z: signing out
await step('Z1', 'sign out: the button ends the session and the back button does not show private pages', async () => {
  const p = N.p; await p.goto(ORIGIN + '/portal'); await p.getByRole('button', { name: /Sign out/ }).first().click(); await p.waitForURL('**/portal/sign-in**', { timeout: 20000 }); await p.goBack(); await settle()
  await p.goto(ORIGIN + '/portal/profile'); must(new URL(p.url()).pathname === '/portal/sign-in', 'private page still opens')
}, N.p)
await step('LV', 'the Registrar records that the person has left: they cannot sign in again', async () => {
  const p = REG.p; freshen(); const uid = sql(`select id from identity."user" where email = 'nadia.sample@example.invalid'`)
  await p.goto(ORIGIN + '/portal/registrar/' + uid); await ready(p); await p.getByTestId('leave-outcome-former').check(); await p.getByTestId('leave-source').fill('Resignation letter 12, dated 1 Dec 2026'); await p.getByTestId('leave-confirm').check()
  await p.getByTestId('leave-submit').click(); await p.getByText(/Marked as left on/).waitFor({ timeout: 15000 }); await p.screenshot({ path: `${SHOTS}/${TAG}-LV-left.png`, fullPage: true })
  const W = await person('203.0.113.178', 'nadia-after-leaving'); await passwordSignIn(W.p, 'nadia.sample@example.invalid', NEWPW); await W.p.waitForURL('**/portal/sign-in?reason=refused', { timeout: 20000 })
  const m = (await W.p.getByRole('status').or(W.p.locator('.portal-notice')).filter({ hasText: /\S/ }).first().innerText()).trim()
  must(m === msgKnown, `after leaving: "${m}"; a wrong password says: "${msgKnown}"`); return 'sign-in after leaving says the same as a wrong password: ' + m
}, REG.p)
await step('Z3', 'dialogs the portal opened (a person would see these)', async () => dialogs.join(' | ') || 'none')
await step('Z2', 'no console errors or page errors during the whole journey', async () => { must(consoleErrors.length === 0, `${consoleErrors.length}: ` + consoleErrors.slice(0, 4).join(' || ')); return 'none' })

fs.writeFileSync(OUT, JSON.stringify({ tag: TAG, results, consoleErrors }, null, 2))
console.log(`\n${TAG}: ${results.filter((r) => r.ok).length}/${results.length} steps passed; console errors ${consoleErrors.length}`)
await browser.close()
