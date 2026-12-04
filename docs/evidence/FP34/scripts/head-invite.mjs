/**
 * FP-34: a head of department invites into their own department, the person claims, the head confirms. Production build, scratch database made by
 * portal-judge-seed.ts. Nothing here is real: Sample people, example.invalid, no email is sent.
 * Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, TAG.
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
  p.on('console', (m) => { if (m.type() === 'error' && !((/status of 401/.test(m.text()) && /sign-in|recover/.test(p.url())) || (/status of 404/.test(m.text()) && /nothing-here|\?for=|\/portal\/department\/invite/.test(p.url()) && label === 'faculty-physics'))) consoleErrors.push(`${label} ${p.url().replace(ORIGIN, '')}: ${m.text().slice(0, 200)}`) })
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

const optionsOf = (p) => p.getByTestId('invite-department').locator('option').evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent.trim() })))

// ============ H: the head of Physics
const H = await person('203.0.113.181', 'head-physics'); current = H.p
await step('H1', 'the head of Physics signs in (first time) and has the invite link on home and on the department page', async () => {
  await enrol(H, 'judge.head.physics@example.invalid', PASSWORD); freshen()
  must(await H.p.getByText('Invite someone to your department').count() >= 1, 'no tile on home')
  await H.p.screenshot({ path: `${SHOTS}/${TAG}-H1-home.png`, fullPage: true })
  await H.p.goto(ORIGIN + '/portal/department'); must(await H.p.getByTestId('invite-link').count() === 1, 'no link on the department page')
}, H.p)
let link = ''
await step('H2', 'the invite page names Physics, offers only Physics (already chosen), and an invitation shows the link once', async () => {
  freshen(); const p = H.p
  await p.goto(ORIGIN + '/portal/department/invite'); await ready(p)
  must((await p.getByTestId('head-invite-intro').innerText()).includes('Physics'), 'intro does not name Physics')
  const opts = (await optionsOf(p)).filter((o) => o.v !== '')
  must(opts.length === 1 && opts[0].t === 'Physics', 'options: ' + JSON.stringify(opts))
  must(await p.getByTestId('invite-department').inputValue() === 'Physics', 'Physics is not chosen for the head')
  await p.getByTestId('invite-name').fill('Dr Sara Sample'); await p.getByTestId('invite-email').fill('sara.sample@example.invalid'); await p.getByTestId('invite-recordRef').fill('sample-person-31')
  await p.getByTestId('invite-submit').click(); await p.getByTestId('invite-result').waitFor()
  const text = await p.getByTestId('invite-text').innerText(); link = text.match(/https?:\/\/\S+\/portal\/claim\/\S+/)?.[0] ?? ''
  must(link, 'no link in the message')
  must(text.includes('Your head of department has invited you') && !text.includes("Registrar's office has invited"), 'the message names the wrong inviter: ' + text.slice(0, 160))
  must(!(await p.locator('main').innerText()).includes('no active head'), 'the page says Physics has no head')
  await p.screenshot({ path: `${SHOTS}/${TAG}-H2-invited.png`, fullPage: true }); return link.replace(/claim\/.*/, 'claim/<token>')
}, H.p)
await step('H3', 'the head’s list shows the new invitation, waiting to be used', async () => {
  await H.p.goto(ORIGIN + '/portal/department/invite'); const rows = H.p.getByTestId('invite-row')
  await rows.first().waitFor(); const t = await rows.first().innerText(); must(t.includes('Dr Sara Sample') && /Waiting to be used/.test(t), t.slice(0, 120)); return t.replace(/\s+/g, ' ').slice(0, 120)
}, H.p)
await step('H4', 'the database records who invited (the head) and the department (Physics)', async () => {
  const r = sql(`select d."email" || '|' || i."department" || '|' || i."delivery" from identity.invitation i join identity."user" d on d."id" = i."invitedBy" where i."recordRef" = 'sample-person-31'`)
  must(r === 'judge.head.physics@example.invalid|Physics|shown', r); return r
})

// ============ N: the new person claims; the head confirms (not the Registrar)
const N = await person('203.0.113.182', 'sara'); current = N.p
await step('N1', 'the person claims the account, adds a passkey and waits for the head', async () => {
  const p = N.p; await p.goto(link); await p.getByLabel('Choose a password').fill(NEWPW); await p.getByLabel('Type it again').fill(NEWPW); await p.getByTestId('claim-submit').click()
  await p.waitForURL('**/portal/sign-in?reason=claimed'); await enrol(N, 'sara.sample@example.invalid', NEWPW, '**/portal/pending')
}, N.p)
await step('H5', 'the head sees them waiting and confirms; they are let in', async () => {
  freshen(); await H.p.goto(ORIGIN + '/portal/activate'); const li = H.p.locator('[data-testid=pending-list] li').first(); await li.waitFor()
  must((await li.innerText()).includes('Dr Sara Sample'), 'not in the list')
  must(!(await li.innerText()).includes('No active head'), 'shown as a fallback case')
  await H.p.getByTestId('activate').click(); await H.p.waitForURL('**/portal/activate?decided=activated')
  await N.p.goto(ORIGIN + '/portal'); await settle(); must(new URL(N.p.url()).pathname === '/portal', N.p.url())
  const by = sql(`select r."email" from identity.account_review a join identity."user" r on r."id" = a."reviewerId" where a."decision" = 'activated' order by a."at" desc limit 1`)
  must(by === 'judge.head.physics@example.invalid', 'confirmed by ' + by); return 'confirmed by ' + by
}, H.p)

// ============ L: the limits
const F = await person('203.0.113.183', 'faculty-physics'); current = F.p
await step('L1', 'a plain faculty member opening the head’s invite page gets "not found"; no invite link on their home', async () => {
  await enrol(F, 'judge.faculty.physics@example.invalid', PASSWORD); const r = await F.p.goto(ORIGIN + '/portal/department/invite')
  must(r.status() === 404, 'status ' + r.status()); must(await F.p.getByText('Invite someone to your department').count() === 0, 'link on home'); return 'status ' + r.status()
}, F.p)
const B = await person('203.0.113.184', 'head-botany'); current = B.p
await step('L2', 'the head of Botany sees only Botany: one department in the form, and none of Physics’s invitations', async () => {
  await enrol(B, 'judge.head.botany@example.invalid', PASSWORD); freshen(); await B.p.goto(ORIGIN + '/portal/department/invite'); await ready(B.p)
  const opts = (await optionsOf(B.p)).filter((o) => o.v !== ''); must(opts.length === 1 && opts[0].t === 'Botany', JSON.stringify(opts))
  const page = await B.p.locator('main').innerText(); must(!page.includes('Dr Sara Sample') && !page.includes('sara.sample'), 'sees a Physics invitation'); return 'Botany only'
}, B.p)
await step('L3', 'a head cannot be talked into another department: the server refuses a Physics invitation from the Botany head and writes nothing', async () => {
  freshen(); const before = sql(`select count(*) from identity.invitation`)
  const out = await B.p.evaluate(async () => {
    // The page offers only Botany, so ask the same form action for Physics the way a hand-made request would.
    const sel = document.querySelector('[data-testid=invite-department]'); const o = document.createElement('option'); o.value = 'Physics'; o.textContent = 'Physics'; sel.appendChild(o)
    return sel.options.length
  })
  await B.p.getByTestId('invite-department').selectOption('Physics'); await B.p.getByTestId('invite-name').fill('Dr Wrong Department'); await B.p.getByTestId('invite-email').fill('wrong.dept@example.invalid'); await B.p.getByTestId('invite-recordRef').fill('sample-person-32')
  await B.p.getByTestId('invite-submit').click(); await alertOf(B.p).waitFor()
  const after = sql(`select count(*) from identity.invitation`); must(before === after, `invitations ${before} -> ${after}`); must(out >= 2, 'option not added')
  return 'refused: ' + (await alertOf(B.p).innerText()).replace(/\s+/g, ' ').slice(0, 100)
}, B.p)

// ============ R: the Registrar is unchanged
const REG = await person('203.0.113.185', 'registrar'); current = REG.p
await step('R1', 'the Registrar’s invite page still offers every department and shows the head’s invitation', async () => {
  await enrol(REG, 'judge.registrar@example.invalid', PASSWORD); freshen(); await REG.p.goto(ORIGIN + '/portal/registrar/invite'); await ready(REG.p)
  const opts = (await optionsOf(REG.p)).filter((o) => o.v !== ''); must(opts.length >= 20, opts.length + ' departments')
  const page = await REG.p.locator('main').innerText(); must(page.includes('Dr Sara Sample'), 'head’s invitation not listed'); await REG.p.screenshot({ path: `${SHOTS}/${TAG}-R1-registrar.png`, fullPage: true }); return opts.length + ' departments'
}, REG.p)
await step('R2', 'the Registrar can still invite into Botany', async () => {
  freshen(); const p = REG.p; await p.getByTestId('invite-name').fill('Dr Registrar Invited'); await p.getByTestId('invite-email').fill('reg.invited@example.invalid')
  await p.getByTestId('invite-department').selectOption('Botany'); await p.getByTestId('invite-recordRef').fill('sample-person-33'); await p.getByTestId('invite-submit').click(); await p.getByTestId('invite-result').waitFor()
}, REG.p)
await step('Z2', 'no console errors or page errors during the run', async () => { must(consoleErrors.length === 0, `${consoleErrors.length}: ` + consoleErrors.slice(0, 4).join(' || ')); return 'none' })

fs.writeFileSync(OUT, JSON.stringify({ tag: TAG, results, consoleErrors }, null, 2))
console.log(`\n${TAG}: ${results.filter((r) => r.ok).length}/${results.length} steps passed; console errors ${consoleErrors.length}`)
await browser.close()
