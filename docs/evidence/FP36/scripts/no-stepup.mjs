/**
 * FP-36 (ADR-0037): no passkey re-confirmation. Every step sets the session's last passkey proof to three hours ago first.
 * STEPUP=off (default): a head and the Registrar invite with no confirmation. STEPUP=on (server has PORTAL_STEP_UP=on): the old rule is back.
 * Production build, scratch databases, Sample people, no email. Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, TAG, STEPUP.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, CMSDB, SITELOG, OUT, SHOTS, TAG = 'run' } = process.env
const sql = (q, db = PDB) => execFileSync('psql', [db, '-tAc', q]).toString().trim()
const freshen = () => sql(`update identity.session_assurance set "verifiedAt" = now() - interval '3 hours'`)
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

const STEPUP = process.env.STEPUP ?? 'off'
const fill = async (p, name, email, ref) => { await p.getByTestId('invite-name').fill(name); await p.getByTestId('invite-email').fill(email); await p.getByTestId('invite-recordRef').fill(ref) }
const invitations = () => Number(sql(`select count(*) from identity.invitation`))
const confirmWords = /Confirm it is you|confirm with your passkey|confirm it is you/i

const H = await person('203.0.113.201', 'head-physics'); current = H.p
await step('H1', 'the head of Physics signs in (first time)', async () => { await enrol(H, 'judge.head.physics@example.invalid', PASSWORD) }, H.p)
if (STEPUP === 'off') {
  await step('A1', 'proof three hours old: the invite page shows no "confirm it is you" notice, and the invitation is made', async () => {
    freshen(); await H.p.goto(ORIGIN + '/portal/department/invite'); await ready(H.p)
    must(await H.p.getByTestId('invite-needs-fresh').count() === 0, 'the confirm notice is showing')
    await fill(H.p, 'Dr Sara Sample', 'sara.sample@example.invalid', 'sample-person-31'); await H.p.getByTestId('invite-submit').click()
    await H.p.getByTestId('invite-result').waitFor(); await H.p.screenshot({ path: `${SHOTS}/${TAG}-A1-no-confirm.png`, fullPage: true }); return 'made'
  }, H.p)
  await step('A2', 'the security page does not ask the head to confirm either', async () => {
    freshen(); await H.p.goto(ORIGIN + '/portal/security'); await ready(H.p)
    const t = await H.p.locator('main').innerText(); must(!/Confirm it is you/i.test(t), 'the security page asks to confirm')
    await H.p.screenshot({ path: `${SHOTS}/${TAG}-A2-security.png`, fullPage: true }); return 'no confirm card'
  }, H.p)
  const REG = await person('203.0.113.202', 'registrar'); current = REG.p
  await step('A3', 'the Registrar, proof three hours old, invites without confirming', async () => {
    await enrol(REG, 'judge.registrar@example.invalid', PASSWORD); freshen(); const p = REG.p; await p.goto(ORIGIN + '/portal/registrar/invite'); await ready(p)
    must(await p.getByTestId('invite-needs-fresh').count() === 0, 'the confirm notice is showing')
    await fill(p, 'Dr Registrar Invited', 'reg.invited@example.invalid', 'sample-person-98'); await p.getByTestId('invite-department').selectOption('Botany'); await p.getByTestId('invite-submit').click(); await p.getByTestId('invite-result').waitFor()
  }, REG.p)
} else {
  await step('B1', 'setting on, proof three hours old: the invite page says to confirm, and the server refuses the invitation', async () => {
    freshen(); await H.p.goto(ORIGIN + '/portal/department/invite'); await ready(H.p)
    must(await H.p.getByTestId('invite-needs-fresh').count() === 1, 'the confirm notice is not showing')
    const before = invitations()
    const sub = H.p.getByTestId('invite-submit'); if (await sub.isEnabled().catch(() => false)) { await fill(H.p, 'Dr Sara Sample', 'sara.sample@example.invalid', 'sample-person-31'); await sub.click(); await H.p.waitForTimeout(1500) }
    must(invitations() === before, `invitations ${before} -> ${invitations()}`); await H.p.screenshot({ path: `${SHOTS}/${TAG}-B1-asks-to-confirm.png`, fullPage: true }); return 'asked to confirm, nothing made'
  }, H.p)
}
await step('Z2', 'no console errors or page errors during the run', async () => { must(consoleErrors.length === 0, `${consoleErrors.length}: ` + consoleErrors.slice(0, 4).join(' || ')); return 'none' })
fs.writeFileSync(OUT, JSON.stringify({ tag: TAG, stepup: STEPUP, results, consoleErrors }, null, 2))
console.log(`\n${TAG}: ${results.filter((r) => r.ok).length}/${results.length} steps passed; console errors ${consoleErrors.length}`)
await browser.close()
