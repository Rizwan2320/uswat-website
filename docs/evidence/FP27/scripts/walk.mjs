/**
 * FP-27: faculty articles end to end, in a real browser, against a stand-in public site that checks the signature.
 * Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, SITE_LOG, SITE_ORIGIN. Everything is Sample (example.invalid).
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, SHOTS, SITE_LOG, SITE_ORIGIN } = process.env
const ready = (p) => p.locator('form.portal-article-form[data-ready=true]').waitFor()
const results = []
const rec = (id, ok, note) => { results.push({ id, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${note}`) }
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const freshen = () => sql(`update identity.session_assurance set "verifiedAt" = now()`)
fs.mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch()
const problems = []
const BODY1 = 'Sample text about the soil and water of the Swat valley. '.repeat(5).trim()
const BODY2 = 'Sample text about glaciers and rivers in the north of the valley. '.repeat(6).trim()
const shot = (p, name) => p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true, caret: 'initial' })
const uuid = (u) => u.match(/articles\/([0-9a-f-]{36})/)?.[1]
const siteLines = () => (fs.existsSync(SITE_LOG) ? fs.readFileSync(SITE_LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
async function waitSite(n, ms = 20000) {
  const t = Date.now()
  while (Date.now() - t < ms) { if (siteLines().length >= n) return siteLines(); await new Promise((r) => setTimeout(r, 500)) }
  return siteLines()
}

async function person(ip, label, viewport = { width: 1280, height: 1000 }) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${label} console: ${m.text().slice(0, 2500)} @ ${p.url().replace(ORIGIN, '')}`) })
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 160)} @ ${p.url().replace(ORIGIN, '')}`))
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  return { ctx, p }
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
async function fillArticle(p, { title, summary, body, language = 'en', keywords = 'soil, water', topic = 'research' }) {
  await p.getByLabel('Language').selectOption(language)
  await p.getByLabel('Topic').selectOption(topic)
  await p.locator('input[name=title]').fill(title)
  await p.locator('textarea[name=summary]').fill(summary)
  await p.locator('textarea[name=body]').fill(body)
  await p.locator('input[name=keywords]').fill(keywords)
}
async function writeAndSubmit(p, a) {
  await p.goto(ORIGIN + '/portal/articles/new')
await ready(p)
  await fillArticle(p, a)
  await p.getByTestId('submit-article').click()
  await p.waitForURL('**/portal/articles?sent=1', { timeout: 60000 })
  return sql(`select id from identity.article order by "createdAt" desc limit 1`)
}
async function decide(p, id, how, note) {
  freshen()
  await p.goto(ORIGIN + `/portal/articles/review/${id}`)
  if (how === 'approve') { await p.getByTestId('approve').click() } else { await p.getByTestId('ask-changes').click(); if (note) await p.locator('textarea[name=note]').fill(note); await p.getByTestId('send-changes').click() }
}
await fetch(ORIGIN + '/portal/sign-in')

// ---- the author: write, too short, send, take back, send again
const au = await person('203.0.113.181', 'author')
const A = au.p
await enrol(A, 'demo.faculty.physics@example.invalid')
const homeText = await A.locator('body').innerText()
rec('home offers Write an article to an author, and no Review articles', homeText.includes('Write an article') && !homeText.includes('Review your department’s articles'), 'home tiles')
await shot(A, 'author-home')
await A.goto(ORIGIN + '/portal/articles')
await shot(A, 'author-list-empty')
rec('empty list says so and offers a new article', (await A.getByTestId('articles-empty').count()) === 1 && (await A.getByTestId('new-article').count()) === 1, 'list')
await A.getByTestId('new-article').click()
await A.waitForURL('**/portal/articles/new')
await fillArticle(A, { title: 'Soil and water in Swat', summary: 'A sample summary about the valley.', body: 'Too short.' })
// FP-28: the editor keeps Send for review off until the checklist is ready, and saves the draft by itself
const sendOff = await A.getByTestId('submit-article').isDisabled()
const shortMsg = await A.getByTestId('check-body').innerText()
await A.getByTestId('save-state').filter({ hasText: /^Saved\s/ }).waitFor({ timeout: 20000 })
const id1 = uuid(A.url())
rec('too-short article is saved as a draft but cannot be sent, and says why', sendOff && /200/.test(shortMsg) && !!id1 && sql(`select status from identity.article where id='${id1}'`) === 'draft', `${shortMsg} · url has id ${!!id1}`)
await shot(A, 'author-too-short')
await A.locator('textarea[name=body]').fill(BODY1)
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
rec('a finished article is sent for review and the list says so', (await A.getByTestId('sent-notice').count()) === 1 && (await A.getByTestId('article-state').first().innerText()) === 'With your department', 'state')
await shot(A, 'author-sent')
rec('the Physics reviewer was told one article is waiting; nobody else was', sql(`select count(*) from identity.notification n join identity."user" u on u.id=n."userId" where n.kind='article-waiting' and u.email='demo.head.physics@example.invalid'`) === '1' && sql(`select count(*) from identity.notification where kind='article-waiting'`) === '1', 'notice rows')
await A.goto(ORIGIN + `/portal/articles/${id1}`)
await ready(A)
rec('a submitted article is locked and can be taken back', (await A.getByTestId('locked-note').count()) === 1 && (await A.getByTestId('save-draft').count()) === 0 && (await A.getByTestId('withdraw').count()) === 1, 'locked page')
await shot(A, 'author-locked')
await A.getByTestId('withdraw').click()
await A.getByTestId('save-draft').waitFor()
rec('taking it back makes it a draft again', sql(`select status from identity.article where id='${id1}'`) === 'draft', 'draft')
await A.locator('textarea[name=summary]').fill('A better sample summary about the soil and water of the valley.')
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')

// ---- another department sees nothing; the Physics head returns it, then approves
const ch = await person('203.0.113.182', 'chemistry')
await enrol(ch.p, 'demo.head.chemistry@example.invalid')
await ch.p.goto(ORIGIN + '/portal/articles/review')
rec('a Chemistry reviewer sees an empty queue', (await ch.p.getByTestId('queue-empty').count()) === 1, 'queue')
const res404 = await ch.p.goto(ORIGIN + `/portal/articles/review/${id1}`)
rec('and cannot open the Physics article', res404?.status() === 404, `HTTP ${res404?.status()}`)
const hd = await person('203.0.113.183', 'head')
const H = hd.p
await enrol(H, 'demo.head.physics@example.invalid')
rec('home offers Review articles to a reviewer', (await H.locator('body').innerText()).includes('Review your department’s articles'), 'home')
await H.goto(ORIGIN + '/portal/articles/review')
await shot(H, 'head-queue')
rec('the Physics reviewer sees one article', (await H.getByTestId('queue-row').count()) === 1, 'queue rows')
await H.getByRole('link', { name: /^Read:/ }).click()
await H.getByTestId('article-body').waitFor()
await shot(H, 'head-detail')
rec('the reviewer reads the whole article, author and department', (await H.getByTestId('article-body').innerText()).includes('Swat valley') && (await H.locator('body').innerText()).includes('Dr Faculty Physics'), 'detail')
await H.getByTestId('ask-changes').click()
await H.getByTestId('send-changes').click()
await H.getByTestId('note-error').waitFor()
rec('asking for changes without a note is refused with words', /Write a note/.test(await H.getByTestId('note-error').innerText()), 'note error')
await H.locator('textarea[name=note]').fill('Please add a source for the soil figures.')
await H.getByTestId('send-changes').click()
await H.waitForURL('**/portal/articles/review?decided=changes')
rec('returned with a note: nothing public, nothing queued for the site', sql(`select status||':'||"reviewNote" from identity.article where id='${id1}'`) === 'draft:Please add a source for the soil figures.' && sql(`select count(*) from identity.article_published`) === '0' && sql(`select count(*) from identity.article_sync`) === '0', 'rows')
await A.goto(ORIGIN + '/portal/articles')
rec('the author sees "Returned with a note" and reads it', (await A.getByTestId('article-state').first().innerText()) === 'Returned with a note', 'state')
await A.goto(ORIGIN + `/portal/articles/${id1}`)
await ready(A)
rec('the note is shown on the article page', (await A.getByTestId('review-note').innerText()).includes('Please add a source'), 'note')
await shot(A, 'author-returned')
await A.locator('textarea[name=body]').fill(BODY1 + '\n\nSource: a sample field survey, 2026.')
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
await decide(H, id1, 'approve')
await H.waitForURL('**/portal/articles/review?decided=approved')

// ---- the stand-in site gets one signed publish message
const got = await waitSite(1)
const slug1 = sql(`select slug from identity.article_published where "articleId"='${id1}'`)
const m1 = got[0]?.message
rec('the stand-in site received one signed publish message with the right slug, author and department', got.length === 1 && got[0].verified && m1?.kind === 'article' && m1?.action === 'publish' && m1?.slug === slug1 && m1?.subject === 'dr-faculty-physics' && m1?.department === 'Physics' && m1?.portalId === id1 && /Source: a sample field survey/.test(m1?.body ?? ''), JSON.stringify({ n: got.length, verified: got[0]?.verified, action: m1?.action, slug: m1?.slug, subject: m1?.subject, department: m1?.department }))
await A.goto(ORIGIN + '/portal/articles')
await A.getByTestId('article-sync').first().waitFor()
rec('the author sees Published and "On the website"', (await A.getByTestId('article-state').first().innerText()) === 'Published' && (await A.getByTestId('article-sync').first().innerText()) === 'On the website', 'list')
await shot(A, 'author-published')
rec('the author has a notice that it was approved', sql(`select count(*) from identity.notification n join identity."user" u on u.id=n."userId" where n.kind='article-approved' and u.email='demo.faculty.physics@example.invalid'`) === '1', 'notice')

// ---- editing a published article does not change what is public
await A.goto(ORIGIN + `/portal/articles/${id1}`)
await ready(A)
rec('the page says a public version exists', (await A.getByTestId('published-note').count()) === 1, 'note')
await A.locator('input[name=title]').fill('Soil and water in Swat, second edition')
await A.getByTestId('save-draft').click()
await A.getByTestId('save-state').filter({ hasText: /^Saved\s/ }).waitFor({ timeout: 20000 })
rec('saving an edit keeps the public copy as approved', sql(`select title from identity.article_published where "articleId"='${id1}'`) === 'Soil and water in Swat' && sql(`select title from identity.article where id='${id1}'`) === 'Soil and water in Swat, second edition', 'copy vs draft')

// ---- take it down
freshen()
await A.goto(ORIGIN + `/portal/articles/${id1}`)
await ready(A)
await A.getByTestId('unpublish').click()
await A.getByTestId('confirm-box').waitFor()
await shot(A, 'author-unpublish-confirm')
await A.getByTestId('confirm-yes').click()
const got2 = await waitSite(2)
rec('taking it down sends one signed unpublish message at once', got2.length === 2 && got2[1].verified && got2[1].message?.action === 'unpublish' && got2[1].message?.slug === slug1, JSON.stringify({ n: got2.length, action: got2[1]?.message?.action }))
await A.goto(ORIGIN + '/portal/articles')
rec('the list says "Taken down" or "Returned" for that article, not Published', !(await A.getByTestId('article-state').first().innerText()).startsWith('Published'), await A.getByTestId('article-state').first().innerText())

// ---- the site is down: the approval stands, the author can send again
await fetch(SITE_ORIGIN + '/__mode', { method: 'POST', body: JSON.stringify({ status: 503 }) })
const id2 = await writeAndSubmit(A, { title: 'Glaciers and rivers', summary: 'A sample summary about the north.', body: BODY2 })
await decide(H, id2, 'approve')
await H.waitForURL('**/portal/articles/review?decided=approved')
await waitSite(3)
await A.goto(ORIGIN + '/portal/articles')
const row2 = A.locator('[data-testid=article-row]', { hasText: 'Glaciers and rivers' })
await row2.getByTestId('article-sync').waitFor()
rec('with the site down the article stays approved and says the site did not accept it', sql(`select count(*) from identity.article_published where "articleId"='${id2}'`) === '1' && /did not accept/.test(await row2.getByTestId('article-sync').innerText()), await row2.getByTestId('article-sync').innerText())
await shot(A, 'author-site-down')
await fetch(SITE_ORIGIN + '/__mode', { method: 'POST', body: JSON.stringify({ status: 200 }) })
await row2.getByTestId('resend').click()
await A.getByText('On the website').first().waitFor()
const got3 = await waitSite(4)
rec('Send again reaches the site once it is back, and the list says so', got3.length === 4 && got3[3].verified && got3[3].message?.action === 'publish' && got3[3].message?.portalId === id2 && /On the website/.test(await row2.getByTestId('article-sync').innerText()), JSON.stringify({ n: got3.length }))

// ---- a department with no reviewer: the Registrar decides
const bo = await person('203.0.113.184', 'botany')
await enrol(bo.p, 'demo.faculty.botany@example.invalid')
const id3 = await writeAndSubmit(bo.p, { title: 'Plants of the lower valley', summary: 'A sample summary about plants.', body: BODY1 })
await H.goto(ORIGIN + '/portal/articles/review')
rec('the Physics reviewer does not see the Botany article', (await H.getByTestId('queue-row').count()) === 0, 'queue')
const rg = await person('203.0.113.185', 'registrar')
await enrol(rg.p, 'fp22.reg@example.invalid')
await rg.p.goto(ORIGIN + '/portal/articles/review')
const rrows = await rg.p.getByTestId('queue-row').count()
rec('the Registrar sees it, marked as the fallback', rrows === 1 && /registrar/i.test(await rg.p.getByTestId('queue-row').innerText()), `rows ${rrows}`)
await shot(rg.p, 'registrar-queue')
await decide(rg.p, id3, 'approve')
await rg.p.waitForURL('**/portal/articles/review?decided=approved')
const got4 = await waitSite(5)
rec('the fallback approval is logged as such and reaches the site with the Botany department', sql(`select fallback from identity.article_review where "articleId"='${id3}'`) === 't' && got4[4]?.message?.department === 'Botany' && got4[4]?.message?.subject === 'dr-faculty-botany', JSON.stringify({ dept: got4[4]?.message?.department }))

// ---- an Urdu article
const idU = await writeAndSubmit(A, { title: 'سوات کی مٹی', summary: 'وادی کی مٹی کے بارے میں ایک نمونہ خلاصہ۔', body: 'وادی سوات کی مٹی کے بارے میں نمونہ متن۔ '.repeat(12), language: 'ur', keywords: 'مٹی, پانی' })
await H.goto(ORIGIN + `/portal/articles/review/${idU}`)
const dir = await H.getByTestId('article-body').getAttribute('dir')
rec('an Urdu article reads right to left for the reviewer', dir === 'rtl', `dir=${dir}`)
await decide(H, idU, 'approve')
await H.waitForURL('**/portal/articles/review?decided=approved')
rec('its address is ASCII, starting "article-"', /^article-[0-9a-f]{8}$/.test(sql(`select slug from identity.article_published where "articleId"='${idU}'`)), sql(`select slug from identity.article_published where "articleId"='${idU}'`))

// ---- phone width: no sideways scrolling
await A.setViewportSize({ width: 390, height: 844 })
await H.setViewportSize({ width: 390, height: 844 })
const wide = async (p, path, name) => {
  await p.goto(ORIGIN + path)
  await p.waitForLoadState('networkidle').catch(() => {})
  const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }))
  await shot(p, name)
  rec(`phone width: ${name} does not scroll sideways`, o.sw <= o.iw, `${o.sw} <= ${o.iw}`)
}
await wide(A, '/portal/articles', 'phone-author-list')
await wide(A, `/portal/articles/${id1}`, 'phone-author-editor')
await wide(A, '/portal/articles/new', 'phone-author-new')
const id4 = await writeAndSubmit(A, { title: 'A very long unbroken title '.padEnd(120, 'x'), summary: 'S', body: 'y'.repeat(60) + ' ' + 'https://example.invalid/' + 'z'.repeat(150) + ' ' + BODY2 })
await wide(H, '/portal/articles/review', 'phone-head-queue')
await wide(H, `/portal/articles/review/${id4}`, 'phone-head-detail')

// ---- the quiet checks
const plain = await person('203.0.113.186', 'outsider')
const noSession = await plain.p.goto(ORIGIN + '/portal/articles')
rec('without a session the articles page does not show articles', !/Write a new article/.test(await plain.p.locator('body').innerText()), `ended at ${plain.p.url().replace(ORIGIN, '')} (HTTP ${noSession?.status()})`)
rec('no browser console errors or page errors during the run', problems.length === 0, problems.slice(0, 5).join(' | ') || 'none')
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
