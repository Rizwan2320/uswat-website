/**
 * FP-32: the typing race. Open the article editor on a slow phone (CPU throttled 6x, a slow 4G network), start typing the instant the
 * page's HTML arrives, and compare what is in the fields after the page has finished loading with what was typed.
 * Env: ORIGIN, PASSWORD, PDB (psql url of the identity db), OUT (json), N (loads, default 20), TAG ('before' or 'after').
 * Three outcomes per load: the text on screen is right; the checklist (the app's own state) knows it; autosave stored it (read from the database after 4.5 s).
 * A load counts as "raced" only if the fields were typed into before the page was ready (before: no data-ready marker yet; after: the field was
 * already enabled only once ready, so the driver had to wait and the load can never count as raced).
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, TAG = 'run' } = process.env
const N = Number(process.env.N || 20)
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const browser = await chromium.launch()
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': '10.32.0.1' }, viewport: { width: 390, height: 844 } })
const p = await ctx.newPage()
p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
const cdp = await ctx.newCDPSession(p)
await cdp.send('WebAuthn.enable')
await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })

await p.goto(ORIGIN + '/portal/sign-in')
await p.getByLabel('Email address').fill('judge.faculty.physics@example.invalid')
await p.getByLabel('Password').fill(PASSWORD)
await p.getByRole('button', { name: 'Sign in with password' }).click()
await p.waitForURL('**/portal/enrol', { timeout: 30000 })
await p.getByRole('button', { name: 'Add a passkey' }).click()
await p.getByRole('list', { name: 'Save your recovery codes' }).waitFor({ timeout: 60000 })
await p.getByLabel('I have saved these codes').check()
await p.getByRole('button', { name: 'Continue to the portal' }).click()
await p.waitForURL('**/portal', { timeout: 30000 })

const draftId = sql(`select id from identity.article where title = 'Sample: a first draft about spring water'`)
const url = `${ORIGIN}/portal/articles/${draftId}`
await p.goto(url); await p.locator('form.portal-article-form[data-ready=true]').waitFor() // warm the cache once, as a returning author has it

const TITLE = 'Typed at once: spring water levels'
const SUMMARY = 'The spring ran lower in June than in March.'
const rows = []
for (let i = 1; i <= N; i++) {
  const page = await ctx.newPage()
  page.setDefaultTimeout(60000)
  const c = await ctx.newCDPSession(page)
  await c.send('Emulation.setCPUThrottlingRate', { rate: 6 })
  await c.send('Network.enable')
  await c.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
  await c.send('Network.setCacheDisabled', { cacheDisabled: true })
  const t0 = Date.now()
  await page.goto(url, { waitUntil: 'commit' })
  const title = page.locator('input[name=title]')
  const summary = page.locator('textarea[name=summary]')
  await title.fill(TITLE)
  const readyAtFill = await page.evaluate(() => document.querySelector('form.portal-article-form')?.dataset.ready === 'true')
  await summary.fill('')
  await summary.pressSequentially(SUMMARY, { delay: 5 })
  const readyAtEnd = await page.evaluate(() => document.querySelector('form.portal-article-form')?.dataset.ready === 'true')
  await page.locator('form.portal-article-form[data-ready=true]').waitFor()
  await new Promise((r) => setTimeout(r, 1200))
  const got = { title: await title.inputValue(), summary: await summary.inputValue() }
  const ok = got.title === TITLE && got.summary === SUMMARY
  // Does the app know about the text? The checklist is computed from the app's own state; autosave sends that state after a pause.
  const checklistKnows = (await page.locator('[data-testid=check-summary]').getAttribute('data-done')) === 'true'
  await new Promise((r) => setTimeout(r, 4500))
  const saved = sql(`select title || '|' || summary from identity.article where id = '${draftId}'`)
  const savedOk = saved === `${TITLE}|${SUMMARY}`
  rows.push({ i, typedBeforeReady: !readyAtFill, endedBeforeReady: !readyAtEnd, ok, checklistKnows, savedOk, got: ok ? undefined : got, ms: Date.now() - t0 })
  sql(`update identity.article set title = 'Sample: a first draft about spring water', summary = '', rev = 1 where id = '${draftId}'`)
  await page.close()
}
const raced = rows.filter((r) => r.typedBeforeReady || r.endedBeforeReady)
const summaryOut = { tag: TAG, loads: N, racedLoads: raced.length, wrongText: rows.filter((r) => !r.ok).length, wrongTextWhenRaced: raced.filter((r) => !r.ok).length, checklistBlind: rows.filter((r) => !r.checklistKnows).length, notSaved: rows.filter((r) => !r.savedOk).length, rows }
fs.writeFileSync(OUT, JSON.stringify(summaryOut, null, 2))
console.log(`${TAG}: loads=${N} raced=${raced.length} wrongText=${summaryOut.wrongText} checklistBlind=${summaryOut.checklistBlind} notSaved=${summaryOut.notSaved}`)
await browser.close()
