/**
 * FP-30: the chair's quarterly access review in a real browser, against a database seeded by `portal-judge-seed.ts`.
 * Env: ORIGIN, PASSWORD (the judge password), PDB, OUT, SHOTS. All Sample (example.invalid). Virtual passkeys stand in for the laptop's own.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, SHOTS } = process.env
const results = []
const rec = (id, ok, note) => { results.push({ id, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${note}`) }
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const freshen = () => sql(`update identity.session_assurance set "verifiedAt" = now()`)
const stale = () => sql(`update identity.session_assurance set "verifiedAt" = now() - interval '30 minutes'`)
fs.mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch()
const problems = []
const shot = (p, name) => p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, caret: 'initial' })
const ready = (p) => p.locator('form[data-testid=review-form][data-ready=true]').waitFor()
// The expected quarter, worked out here the same way the server does (Pakistan time, UTC+5).
const d = new Date(Date.now() + 5 * 3600_000)
const LABEL = `Q${Math.floor(d.getUTCMonth() / 3) + 1} ${d.getUTCFullYear()}`
async function person(ip, label, viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${label} console: ${m.text().slice(0, 300)} @ ${p.url().replace(ORIGIN, '')}`) })
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 300)} @ ${p.url().replace(ORIGIN, '')}`))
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
const row = (p, name) => p.getByTestId('review-person').filter({ hasText: name })

// ---- fixtures: three more people in Physics (an active one with a passkey and a delegation, one waiting, one who left)
const mkUser = (id, name, status) => {
  sql(`insert into identity."user" ("id","name","email","emailVerified") values ('${id}','${name}','${id}@example.invalid',true)`)
  sql(`insert into identity.account_department ("userId","department") values ('${id}','Physics')`)
  if (status) sql(`insert into identity.account_status ("userId","status") values ('${id}','${status}')`)
}
mkUser('fp30-second', 'Dr Second of Physics (Sample)', null)
mkUser('fp30-waiting', 'Dr Waiting of Physics (Sample)', 'pending-activation')
mkUser('fp30-left', 'Dr Left of Physics (Sample)', 'left')
sql(`insert into identity.passkey ("id","userId","publicKey","credentialID","counter","deviceType","backedUp") values ('fp30-pk','fp30-second','k','fp30-pk',0,'singleDevice',false)`)
const facId = sql(`select id from identity."user" where email = 'judge.faculty.physics@example.invalid'`)
sql(`insert into identity.delegation ("grantorId","delegateId","sections","createdAt","expiresAt") values ('fp30-second','${facId}',array['profile'], now() - interval '1 day', now() + interval '30 days')`)

const hed = await person('203.0.113.221', 'head-physics')
const hbo = await person('203.0.113.222', 'head-botany')
const fac = await person('203.0.113.223', 'faculty-physics')
const reg = await person('203.0.113.224', 'registrar')
await enrol(hed, 'judge.head.physics@example.invalid')
await enrol(hbo, 'judge.head.botany@example.invalid')
await enrol(fac, 'judge.faculty.physics@example.invalid')
await enrol(reg, 'judge.registrar@example.invalid')

// ---- the head's home
await hed.goto(ORIGIN + '/portal')
const tile = hed.locator('a.portal-tile[href="/portal/department/review"]')
rec('home: the head has a tile for the access review, and it says the review is due', (await tile.count()) === 1 && (await tile.innerText()).includes(`Your access review for ${LABEL} is not done yet.`), (await tile.innerText().catch(() => '')).replace(/\s+/g, ' '))
await hed.goto(ORIGIN + '/portal/department')
rec('my department: links to the review', (await hed.getByTestId('review-link').count()) === 1, 'link')

// ---- the review page
await hed.goto(ORIGIN + '/portal/department/review')
await ready(hed)
const names = await hed.getByTestId('review-person').locator('.portal-row-name').allInnerTexts()
rec('review: lists the three people still in the department, not the head and not the person who left', names.length === 3 && !names.some((n) => /Head of Physics|Left/.test(n)), JSON.stringify(names))
const second = row(hed, 'Dr Second')
const meta = (await second.locator('dl').innerText()).replace(/\s+/g, ' ')
rec('review: shows state, delegation, passkeys and last sign-in', /Given 1, received 0/.test(meta) && /Passkeys 1/.test(meta) && /No sign-in yet/.test(meta), meta)
rec('review: the quarter and the due date are named; the head’s own row is explained', (await hed.getByTestId('review-quarter').innerText()).includes(LABEL) && (await hed.getByTestId('review-own').count()) === 1, (await hed.getByTestId('review-quarter').innerText()).trim())
rec('review: Send is off and says how many answers are missing', (await hed.getByTestId('submit-review').isDisabled()) && /Answer for 3 more people/.test(await hed.getByTestId('review-remaining').innerText()), await hed.getByTestId('review-remaining').innerText())
await shot(hed, 's1-review-empty')

await row(hed, 'Dr Author').getByTestId('answer-keep').check()
await second.getByTestId('answer-flag').check()
await row(hed, 'Dr Waiting').getByTestId('answer-keep').check()
rec('review: a flag with no reason keeps Send off', (await hed.getByTestId('submit-review').isDisabled()) && /1 more person/.test(await hed.getByTestId('review-remaining').innerText()), await hed.getByTestId('review-remaining').innerText())
await second.getByTestId('reason').fill('Has not signed in since joining; please check they still need access.')
rec('review: with every answer given and a reason, the remaining line goes', (await hed.getByTestId('review-remaining').count()) === 0, 'no remaining line')
await shot(hed, 's2-review-answered')

// A stale passkey proof: Send stays off with a way to fix it.
stale()
await hed.reload(); await ready(hed)
rec('review: without a recent passkey proof the page says so and Send is off', (await hed.getByTestId('needs-fresh').count()) === 1 && (await hed.getByTestId('submit-review').isDisabled()), 'needs-fresh')
await shot(hed, 's3-review-stale')
freshen()
await hed.reload(); await ready(hed)
await row(hed, 'Dr Author').getByTestId('answer-keep').check()
await row(hed, 'Dr Second').getByTestId('answer-flag').check()
await row(hed, 'Dr Second').getByTestId('reason').fill('Has not signed in since joining; please check they still need access.')
await row(hed, 'Dr Waiting').getByTestId('answer-keep').check()
rec('review: after confirming, every answer given and Send on', await hed.getByTestId('submit-review').isEnabled(), 'enabled')
await hed.getByTestId('submit-review').click()
await hed.getByTestId('review-done').waitFor()
const doneText = await hed.getByTestId('review-done').innerText()
rec('review: sending shows it as done, by whom, how many, how many flagged', /Done on .* by Dr Head of Physics \(Sample\)\. 3 people reviewed, 1 flagged/.test(doneText), doneText.replace(/\s+/g, ' '))
rec('review: the form is gone', (await hed.getByTestId('review-form').count()) === 0, 'no form')
await shot(hed, 's4-review-done')
sql(`update identity.session_assurance set "verifiedAt" = now()`)
await hed.goto(ORIGIN + '/portal')
rec('home: the due notice is gone', !(await tile.innerText()).includes('not done yet'), (await tile.innerText()).replace(/\s+/g, ' '))
const rows = sql(`select count(*) from identity.access_review_item i join identity.access_review r on r.id = i."reviewId" where r.department = 'Physics'`)
rec('record: one review with three items is stored', sql(`select count(*) from identity.access_review where department = 'Physics'`) === '1' && rows === '3', `reviews 1, items ${rows}`)

// ---- who else may open it
const resp = await fac.goto(ORIGIN + '/portal/department/review', { waitUntil: 'domcontentloaded' })
rec('a member of faculty who is not a head gets "not found"', resp.status() === 404, `status ${resp.status()}`)
const stranger = await (await browser.newContext()).newPage()
await stranger.goto(ORIGIN + '/portal/department/review', { waitUntil: 'domcontentloaded' })
rec('a visitor who is not signed in is sent to sign-in', stranger.url().includes('/portal/sign-in'), stranger.url().replace(ORIGIN, ''))

// ---- the Registrar
await reg.goto(ORIGIN + '/portal/registrar/departments')
const phys = reg.locator('[data-testid=department-row][data-key=physics] [data-testid=department-review]')
const bot = reg.locator('[data-testid=department-row][data-key=botany] [data-testid=department-review]')
rec('Registrar: Physics is shown as done, with the date and the head’s name', (await phys.getAttribute('data-done')) === 'yes' && /Done .* by Dr Head of Physics \(Sample\)/.test(await phys.innerText()), (await phys.innerText()).replace(/\s+/g, ' '))
rec('Registrar: Botany is shown as not done', (await bot.getAttribute('data-done')) === 'no' && /Not done/.test(await bot.innerText()), (await bot.innerText()).replace(/\s+/g, ' '))
await shot(reg, 's5-registrar-list')
await reg.goto(ORIGIN + '/portal/registrar/departments/physics')
const flagged = await reg.getByTestId('flagged-person').allInnerTexts()
rec('Registrar: Physics page lists the flagged person with the reason, and only that person', flagged.length === 1 && /Dr Second of Physics/.test(flagged[0]) && /Has not signed in since joining/.test(flagged[0]), JSON.stringify(flagged).slice(0, 160))
await shot(reg, 's6-registrar-physics')
await reg.goto(ORIGIN + '/portal/registrar/departments/botany')
rec('Registrar: Botany page says the head has not done it', /has not done the access review/.test(await reg.getByTestId('review-status').innerText()), (await reg.getByTestId('review-status').innerText()).trim())
const r2 = await fac.goto(ORIGIN + '/portal/registrar/departments/physics', { waitUntil: 'domcontentloaded' })
rec('the flagged list is not open to a head or faculty (Registrar pages answer "not found")', r2.status() === 404, `status ${r2.status()}`)

// ---- Botany head: a different department is untouched
await hbo.goto(ORIGIN + '/portal/department/review'); await ready(hbo)
const botNames = await hbo.getByTestId('review-person').locator('.portal-row-name').allInnerTexts()
rec('another head sees only their own department’s people', botNames.length >= 1 && botNames.every((n) => /Botany/.test(n)) , JSON.stringify(botNames))

// ---- phone width (the Botany head's own page, resized)
await hbo.setViewportSize({ width: 390, height: 844 })
await hbo.goto(ORIGIN + '/portal/department/review'); await ready(hbo)
await hbo.getByTestId('review-person').first().getByTestId('answer-flag').check()
const over = await hbo.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
rec('phone width 390: no sideways scroll on the review page', over <= 0, `overflow ${over}px`)
await shot(hbo, 's7-phone')

rec('no browser console errors or page errors during the run', problems.length === 0, problems.slice(0, 5).join(' | ') || 'none')
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
