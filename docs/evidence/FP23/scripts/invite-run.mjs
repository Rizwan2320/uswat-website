/**
 * FP-23: the Registrar invites a person from the portal, the person claims, the head of department confirms. One local server,
 * scratch portal database fp20, Sample people, example.invalid. Env: ORIGIN, PASSWORD (the Registrar's and the head's), PDB, OUT, SHOTS.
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
async function person(ip, viewport = { width: 1280, height: 1000 }, withKey = true) {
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

const reg = await person('203.0.113.141')
await enrol(reg.p, 'fp22.reg@example.invalid', PASSWORD, '**/portal')
const r = reg.p
await r.goto(ORIGIN + '/portal/registrar')
await r.getByTestId('registrar-invite-link').click()
await r.getByTestId('invite-form').waitFor()
rec('I1 the Registrar search page links to the invite screen, which shows the form and an empty list', (await r.getByTestId('invites-none').count()) === 1, r.url().replace(ORIGIN, ''))
await r.screenshot({ path: `${SHOTS}/01-invite-empty.png`, fullPage: true })

// Empty input is refused and names a field.
await r.getByTestId('invite-submit').click()
await r.getByTestId('invite-error').waitFor()
rec('I2 an empty form is refused, names the field, and creates nothing', (await r.locator('[data-testid$=-error]').count()) >= 2 && sql(`select count(*) from identity.invitation`) === '0', 'a field error shown; 0 invitations')

async function invite(name, email, department, record) {
  await r.getByTestId('invite-name').fill(name)
  await r.getByTestId('invite-email').fill(email)
  await r.getByTestId('invite-department').fill(department)
  await r.getByTestId('invite-recordRef').fill(record)
  await r.getByTestId('invite-submit').click()
  await r.getByTestId('invite-result').waitFor({ timeout: 30000 })
  const text = await r.getByTestId('invite-text').innerText()
  return { text, link: text.match(/https?:\/\/\S+\/portal\/claim\/\S+/)?.[0] }
}

// Invite the person.
const a = await invite('Dr Nadia Sample', 'nadia.sample@example.invalid', 'Department of Computer Science', 'sample-person-03')
rec('I3 the Registrar is shown the message with the link, and told no email is sent', !!a.link && a.text.includes('Dear Dr Nadia Sample') && (await r.getByTestId('invite-result').innerText()).includes('No email is sent'), a.link?.replace(/claim\/.*/, 'claim/<token>'))
await r.screenshot({ path: `${SHOTS}/02-invite-result.png`, fullPage: true })
const token = a.link.split('/portal/claim/')[1]
const dump = sql(`select row_to_json(i)::text from identity.invitation i where "recordRef" = 'sample-person-03'`)
const by = sql(`select (i."invitedBy" = u.id)::text || '|' || coalesce(i.delivery,'null') from identity.invitation i, identity."user" u where i."recordRef"='sample-person-03' and u.email='fp22.reg@example.invalid'`)
rec('I4 the row records who invited and that the link was copied, and holds no token', by === 'true|shown' && !dump.includes(token), `${by}; token in row: ${dump.includes(token)}`)
await r.getByTestId('invite-hide').click()
await r.reload(); await r.waitForLoadState('networkidle')
const html = await r.content()
rec('I5 hiding the message, then reloading, leaves no link anywhere on the page', (await r.getByTestId('invite-result').count()) === 0 && !html.includes(token), 'token absent from page')
const row = await r.getByTestId('invite-row').first().innerText()
rec('I6 the list shows the person, the page address, "Waiting to be used" and "Copied by the Registrar"', row.includes('Dr Nadia Sample') && row.includes('sample-person-03') && row.includes('Waiting to be used') && row.includes('Copied by the Registrar'), row.replace(/\s+/g, ' ').slice(0, 140))
await r.screenshot({ path: `${SHOTS}/03-invite-list.png`, fullPage: true })

// A second invitation, cancelled before use.
const b = await invite('Dr Cancel Sample', 'cancel.sample@example.invalid', 'Department of Computer Science', 'sample-person-04')
await r.getByTestId('invite-hide').click()
await r.getByTestId('invite-row').filter({ hasText: 'Dr Cancel Sample' }).getByTestId('invite-cancel').click()
await r.getByTestId('invite-row').filter({ hasText: 'Dr Cancel Sample' }).getByText('Cancelled').waitFor()
const anon = await person('203.0.113.142', undefined, false)
await anon.p.goto(b.link)
rec('I7 a cancelled invitation shows the unavailable page', (await anon.p.getByTestId('claim-unavailable').count()) === 1, 'claim-unavailable')

// The person claims.
const nadia = await person('203.0.113.143')
await nadia.p.goto(a.link)
rec('I8 the person opens the link and sees their name', (await nadia.p.getByTestId('claim-intro').innerText()).includes('Dr Nadia Sample'), 'claim page')
await nadia.p.getByLabel('Choose a password').fill(NEWPW)
await nadia.p.getByLabel('Type it again').fill(NEWPW)
await nadia.p.getByTestId('claim-submit').click()
await nadia.p.waitForURL('**/portal/sign-in?reason=claimed', { timeout: 30000 })
await enrol(nadia.p, 'nadia.sample@example.invalid', NEWPW, '**/portal/pending')
rec('I9 the person signs in, adds a passkey and waits for the head of department', (await nadia.p.getByTestId('pending-body').innerText()).includes('department head must confirm'), nadia.p.url().replace(ORIGIN, ''))
rec('I10 the account is pending and tied to the page address on the invitation', sql(`select s.status || '|' || s."recordRef" from identity.account_status s join identity."user" u on u.id=s."userId" where u.email='nadia.sample@example.invalid'`) === 'pending-activation|sample-person-03', 'pending-activation|sample-person-03')

// The head confirms.
const head = await person('203.0.113.144')
await enrol(head.p, 'fp22.head@example.invalid', PASSWORD, '**/portal')
await head.p.goto(ORIGIN + '/portal/activate')
const pend = await head.p.locator('[data-testid=pending-list] li').first().innerText()
rec('I11 the head of the same department sees the person waiting', pend.includes('Dr Nadia Sample') && pend.includes('nadia.sample@example.invalid'), pend.replace(/\s+/g, ' ').slice(0, 100))
await head.p.getByTestId('activate').click()
await head.p.waitForURL('**/portal/activate?decided=activated', { timeout: 30000 })
await nadia.p.goto(ORIGIN + '/portal/pending'); await nadia.p.waitForLoadState('networkidle')
await nadia.p.goto(ORIGIN + '/portal/profile'); await nadia.p.waitForLoadState('networkidle')
rec('I12 the person is let in with the same session and the profile opens', new URL(nadia.p.url()).pathname === '/portal/profile' && (await nadia.p.getByRole('heading', { name: 'Your profile' }).count()) === 1, nadia.p.url().replace(ORIGIN, ''))
await nadia.p.screenshot({ path: `${SHOTS}/04-person-profile.png`, fullPage: true })

// Afterwards.
await r.goto(ORIGIN + '/portal/registrar/invite'); await r.waitForLoadState('networkidle')
const used = await r.getByTestId('invite-row').filter({ hasText: 'Dr Nadia Sample' }).innerText()
rec('I13 the Registrar’s list now shows the invitation as Used, with no Cancel button', used.includes('Used') && !used.includes('Cancel'), used.replace(/\s+/g, ' ').slice(0, 100))
await anon.p.goto(a.link)
rec('I14 the same link cannot be used again', (await anon.p.getByTestId('claim-unavailable').count()) === 1, 'claim-unavailable')
await r.getByTestId('invite-name').fill('Dr Dup Sample'); await r.getByTestId('invite-email').fill('NADIA.sample@example.invalid'); await r.getByTestId('invite-department').fill('Department of Computer Science'); await r.getByTestId('invite-recordRef').fill('sample-person-05')
await r.getByTestId('invite-submit').click(); await r.getByTestId('invite-error').waitFor()
rec('I15 inviting an address that already has an account is refused in plain words', (await r.getByTestId('invite-error').innerText()).includes('already has an account') && sql(`select count(*) from identity.invitation where "recordRef"='sample-person-05'`) === '0', 'refused; nothing written')
await r.setViewportSize({ width: 390, height: 844 })
await r.goto(ORIGIN + '/portal/registrar/invite'); await r.waitForLoadState('networkidle')
rec('I16 phone width: the invite screen does not scroll sideways', !(await r.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)), 'scrollWidth <= clientWidth at 390 px')
await r.screenshot({ path: `${SHOTS}/05-invite-phone.png`, fullPage: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
console.log(`${results.filter((x) => x.ok).length} of ${results.length} passed`)
await browser.close()
