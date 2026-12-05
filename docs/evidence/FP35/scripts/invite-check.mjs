/**
 * FP-35: a head's invitation must name a People page in their own department. Production build; the app answers its own signed question
 * through the real /api/portal/person route against a scratch CMS database seeded by seed-people.sql. Nothing here is real.
 * MODE=up: bridge on. MODE=down: bridge setting removed, so the site cannot be asked. Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, TAG, MODE.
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

const MODE = process.env.MODE ?? 'up'
const fill = async (p, name, email, ref) => { await p.getByTestId('invite-name').fill(name); await p.getByTestId('invite-email').fill(email); await p.getByTestId('invite-recordRef').fill(ref) }
const submit = async (p) => { await p.getByTestId('invite-submit').click() }
const invitations = () => Number(sql(`select count(*) from identity.invitation`))
const refused = async (p, ref, email, expect, label) => {
  freshen(); await p.goto(ORIGIN + '/portal/department/invite'); await ready(p)
  const before = invitations(); await fill(p, label, email, ref); await submit(p); await p.getByTestId('invite-error').waitFor()
  const msg = (await p.getByTestId('invite-error').innerText()).replace(/\s+/g, ' ').trim()
  must(msg.includes(expect), `message was "${msg}"`); must(invitations() === before, `invitations ${before} -> ${invitations()}`)
  must(await p.getByTestId('invite-result').count() === 0, 'a link was shown anyway')
  return msg
}

const H = await person('203.0.113.191', 'head-physics'); current = H.p
await step('H1', 'the head of Physics signs in (first time)', async () => { await enrol(H, 'judge.head.physics@example.invalid', PASSWORD); freshen() }, H.p)

if (MODE === 'up') {
  await step('C1', 'a page that exists in the head’s own department: the invitation is made and the link shown', async () => {
    freshen(); await H.p.goto(ORIGIN + '/portal/department/invite'); await ready(H.p); await fill(H.p, 'Dr Sara Sample', 'sara.sample@example.invalid', 'sample-person-31'); await submit(H.p)
    await H.p.getByTestId('invite-result').waitFor(); const t = await H.p.getByTestId('invite-text').innerText(); must(/\/portal\/claim\//.test(t), 'no link')
    await H.p.screenshot({ path: `${SHOTS}/${TAG}-C1-ok.png`, fullPage: true }); return 'made'
  }, H.p)
  await step('C2', 'a page that exists but in another department (Botany): refused in plain words, nothing made', async () => {
    const m = await refused(H.p, 'sample-person-40', 'bina.botany@example.invalid', 'not listed under your department', 'Dr Bina Botany'); await H.p.screenshot({ path: `${SHOTS}/${TAG}-C2-other-department.png`, fullPage: true }); return m
  }, H.p)
  await step('C3', 'a page address nobody has: refused in plain words, nothing made', async () => refused(H.p, 'sample-person-99', 'nobody@example.invalid', 'No public page has that address', 'Dr Nobody'), H.p)
  await step('C4', 'a page with no department set: refused as not in the head’s department, nothing made', async () => refused(H.p, 'sample-person-41', 'nodept@example.invalid', 'not listed under your department', 'Dr No Department'), H.p)
  await step('C5', 'the refused attempts left only the one invitation', async () => { const n = invitations(); must(n === 1, 'invitations: ' + n); return n + ' invitation' }, H.p)
  const REG = await person('203.0.113.192', 'registrar'); current = REG.p
  await step('R1', 'the Registrar is not checked: an invitation for a page nobody has still works', async () => {
    await enrol(REG, 'judge.registrar@example.invalid', PASSWORD); freshen(); const p = REG.p; await p.goto(ORIGIN + '/portal/registrar/invite'); await ready(p)
    await fill(p, 'Dr Registrar Invited', 'reg.invited@example.invalid', 'sample-person-98'); await p.getByTestId('invite-department').selectOption('Botany'); await submit(p); await p.getByTestId('invite-result').waitFor()
  }, REG.p)
} else {
  await step('D1', 'with the public site not reachable from the portal, a head’s invitation is refused in plain words and nothing is made', async () => {
    const m = await refused(H.p, 'sample-person-31', 'sara.sample@example.invalid', 'could not be reached', 'Dr Sara Sample'); await H.p.screenshot({ path: `${SHOTS}/${TAG}-D1-unchecked.png`, fullPage: true }); return m
  }, H.p)
  const REG = await person('203.0.113.193', 'registrar'); current = REG.p
  await step('R1', 'the Registrar can still invite when the site cannot be asked', async () => {
    await enrol(REG, 'judge.registrar@example.invalid', PASSWORD); freshen(); const p = REG.p; await p.goto(ORIGIN + '/portal/registrar/invite'); await ready(p)
    await fill(p, 'Dr Registrar Invited', 'reg.invited@example.invalid', 'sample-person-98'); await p.getByTestId('invite-department').selectOption('Botany'); await submit(p); await p.getByTestId('invite-result').waitFor()
  }, REG.p)
}
await step('Z2', 'no console errors or page errors during the run', async () => { must(consoleErrors.length === 0, `${consoleErrors.length}: ` + consoleErrors.slice(0, 4).join(' || ')); return 'none' })

fs.writeFileSync(OUT, JSON.stringify({ tag: TAG, mode: MODE, results, consoleErrors }, null, 2))
console.log(`\n${TAG}: ${results.filter((r) => r.ok).length}/${results.length} steps passed; console errors ${consoleErrors.length}`)
await browser.close()
