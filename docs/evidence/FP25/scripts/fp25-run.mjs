/**
 * FP-25: the invite screen with a mailer that sends (a local stand-in for Resend), with a send that is refused, and with no key.
 * Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, PHASE ('key' or 'nokey'), FAKE (http://127.0.0.1:4010), LOG.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, SHOTS, PHASE, FAKE, LOG } = process.env
const NEWPW = 'Another-Long-Pass-Phrase-88'
const results = []
const rec = (id, ok, note) => { results.push({ id, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${note}`) }
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const received = () => (fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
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
async function person(ip, withKey = true) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1280, height: 1100 } })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  if (withKey) {
    const cdp = await ctx.newCDPSession(p)
    await cdp.send('WebAuthn.enable')
    await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  }
  return { ctx, p }
}
await fetch(ORIGIN + '/portal/sign-in')
const reg = await person('203.0.113.161')
const r = reg.p
await enrol(r, 'fp22.reg@example.invalid', PASSWORD, '**/portal')
await r.goto(ORIGIN + '/portal/registrar/invite')
async function invite(name, email, record) {
  await r.getByTestId('invite-name').fill(name)
  await r.getByTestId('invite-email').fill(email)
  await r.getByTestId('invite-department').selectOption('Physics')
  await r.getByTestId('invite-recordRef').fill(record)
  await r.getByTestId('invite-submit').click()
}

if (PHASE === 'key') {
  await invite('Dr Nadia Sample', 'nadia.sample@example.invalid', 'sample-person-03')
  await r.getByTestId('invite-sent').waitFor({ timeout: 30000 })
  const html = await r.content()
  const got = received()
  const link = got[0]?.body.text.match(/https?:\/\/\S+\/portal\/claim\/\S+/)?.[0]
  const token = link?.split('/portal/claim/')[1]
  rec('M1 with a key set the screen says the invitation was emailed and shows no message', (await r.getByTestId('invite-result').count()) === 0 && (await r.getByTestId('invite-sent').innerText()).includes('nadia.sample@example.invalid'), (await r.getByTestId('invite-sent').innerText()))
  rec('M2 no link is anywhere on the page', !!token && !html.includes(token), 'token absent from the page')
  rec('M3 the service received one message, to the right person, from the test sender, with the bearer key and the link', got.length === 1 && got[0].body.to[0] === 'nadia.sample@example.invalid' && got[0].body.from === 'onboarding@resend.dev' && got[0].auth?.startsWith('Bearer re_') && !!link, `${got.length} message; from ${got[0]?.body.from}`)
  rec('M4 the row says the invitation was sent, and holds no token', sql(`select delivery from identity.invitation where "recordRef"='sample-person-03'`) === 'sent' && !sql(`select row_to_json(i)::text from identity.invitation i where "recordRef"='sample-person-03'`).includes(token), 'delivery = sent')
  await r.screenshot({ path: `${SHOTS}/01-emailed.png`, fullPage: true })
  // The emailed link works end to end.
  const x = await person('203.0.113.162')
  await x.p.goto(link)
  rec('M5 the emailed link opens the claim page with the person’s name', (await x.p.getByTestId('claim-intro').innerText()).includes('Dr Nadia Sample'), 'claim page')
  // A refused send.
  await fetch(FAKE + '/__mode', { method: 'POST', body: JSON.stringify({ status: 403 }) })
  await r.reload(); await r.waitForLoadState('networkidle')
  await invite('Dr Omar Sample', 'omar.sample@example.invalid', 'sample-person-04')
  await r.getByTestId('invite-result').waitFor({ timeout: 30000 })
  const text = await r.getByTestId('invite-text').innerText()
  rec('M6 when the service refuses, the Registrar is shown the message with the link instead', text.includes('/portal/claim/') && (await r.getByTestId('invite-sent').count()) === 0, 'copy screen shown')
  rec('M7 the refused invitation is not lost: the row exists and says it was shown', sql(`select delivery from identity.invitation where "recordRef"='sample-person-04'`) === 'shown', 'delivery = shown')
  await r.screenshot({ path: `${SHOTS}/02-refused-copy.png`, fullPage: true })
} else {
  await invite('Dr Nadia Sample', 'nadia.sample@example.invalid', 'sample-person-03')
  await r.getByTestId('invite-result').waitFor({ timeout: 30000 })
  rec('M8 with no key the screen is as before: the message is shown and the service is never called', (await r.getByTestId('invite-text').innerText()).includes('/portal/claim/') && received().length === 0, 'copy screen; 0 calls')
}
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
console.log(`${results.filter((x) => x.ok).length} of ${results.length} passed`)
await browser.close()
