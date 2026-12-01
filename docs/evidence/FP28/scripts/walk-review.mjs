/**
 * FP-28 slice b: what changed, reviewer comments on paragraphs and version history, in a real browser, against a stand-in public site that checks the signature.
 * Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, SITE_LOG, SITE_ORIGIN. Everything is Sample (example.invalid).
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, SHOTS, SITE_LOG } = process.env
const ready = (p) => p.locator('form.portal-article-form[data-ready=true]').waitFor()
const results = []
const rec = (id, ok, note) => { results.push({ id, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${note}`) }
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const freshen = () => sql(`update identity.session_assurance set "verifiedAt" = now()`)
fs.mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch()
const problems = []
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
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${label} console: ${m.text().slice(0, 9000)} @ ${p.url().replace(ORIGIN, '')}`) })
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 300)} @ ${p.url().replace(ORIGIN, '')}`))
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
const body = (p) => p.locator('textarea[name=body]')
const bodyText = (p) => body(p).inputValue()
async function select(p, needle) {
  await p.evaluate((n) => {
    const t = document.querySelector('textarea[name=body]')
    const i = t.value.indexOf(n)
    if (i < 0) throw new Error('not in body: ' + n)
    t.focus(); t.setSelectionRange(i, i + n.length)
  }, needle)
}
const state = (p) => p.getByTestId('save-state').getAttribute('data-state')
async function waitSaved(p, ms = 20000) {
  const t = Date.now()
  while (Date.now() - t < ms) { if ((await state(p)) === 'saved') return true; await new Promise((r) => setTimeout(r, 300)) }
  return false
}
const LONGER = ' Sample sentence about the soil and the water of the valley, written to make the article long enough.'.repeat(2)


const P1 = 'First paragraph about the valley and its rivers, written for the sample.'
const P2 = 'Second paragraph about the soil of the terraces, which is rich in clay.'
const P3 = 'Third paragraph about the springs that feed the lower fields every year.'
const P4 = 'Fourth paragraph about what the farmers measured in the last survey season.'
const ORIGINAL = [P1, P2, P3, P4].join('\n\n') + ' Extra sentence to give the article enough length for the checklist, repeated a little for the sample. '.repeat(1)
const countRows = (q) => Number(sql(q))
const cmtCount = (p) => p.locator('[data-testid^="comment-"][data-testid$="-0"], [data-testid^="comment-"]').count()
const slotComments = (p, i) => p.locator(`[data-testid^="comment-${i}-"]:not([data-testid^="comment-save"]):not([data-testid^="comment-remove"]):not([data-testid^="comment-text"]):not([data-testid^="comment-error"]):not([data-testid^="comment-add"])`).count()
async function addComment(p, i, text) {
  await p.getByTestId(`comment-add-${i}`).click()
  await p.getByTestId(`comment-text-${i}`).fill(text)
  await p.getByTestId(`comment-save-${i}`).click()
}

const au = await person('203.0.113.201', 'author')
const A = au.p
await enrol(A, 'demo.faculty.physics@example.invalid')
const hd = await person('203.0.113.202', 'head')
const H = hd.p
await enrol(H, 'demo.head.physics@example.invalid')
const ot = await person('203.0.113.203', 'other')
const O = ot.p
await enrol(O, 'demo.faculty.botany@example.invalid')

// ---- first version: nothing to compare with
await A.goto(ORIGIN + '/portal/articles/new')
await ready(A)
await A.locator('input[name=title]').fill('Terraces of Swat')
await A.locator('textarea[name=summary]').fill('A sample summary about terraces.')
await A.getByLabel('Topic').selectOption('environment')
await body(A).fill(ORIGINAL)
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
const id = sql(`select id from identity.article where title='Terraces of Swat'`)
await H.goto(ORIGIN + `/portal/articles/review/${id}`)
rec('a first version says there is nothing to compare it with', (await H.getByTestId('changes-first').count()) === 1 && (await H.getByTestId('changes-against').count()) === 0, 'first')
await shot(H, 'review-first')

// ---- comments
rec('each paragraph has a Comment button and the counter starts at none', (await H.locator('[data-testid^="comment-add-"]').count()) === 4 && /0 of 10/.test(await H.getByTestId('comments-counter').innerText()), await H.getByTestId('comments-counter').innerText())
await H.getByTestId('comment-add-1').click()
await H.getByTestId('comment-save-1').click()
rec('an empty comment is refused with the reason', (await H.getByTestId('comment-error-1').count()) === 1 && /Write a comment/.test(await H.getByTestId('comment-error-1').innerText()), 'required')
await H.getByTestId('comment-text-1').fill('Please say which terraces. ' + 'x'.repeat(400))
const longLen = (await H.getByTestId('comment-text-1').inputValue()).length
rec('the comment box stops at 300 characters', longLen === 300, `kept ${longLen} of 427 typed`)
await H.getByTestId('comment-save-1').click()
if ((await H.getByTestId('comment-1-0').count()) === 1) await H.getByTestId('comment-remove-1-0').click()
await H.getByTestId('comment-add-1').click()
await H.getByTestId('comment-text-1').fill('Which terraces? Name two of them.')
await H.getByTestId('comment-save-1').click()
await addComment(H, 3, 'Give the year of the survey. ' + 'Q'.repeat(120))
rec('two comments are shown under their own paragraphs and counted', (await slotComments(H, 1)) === 1 && (await slotComments(H, 3)) === 1 && (await slotComments(H, 0)) === 0 && /2 of 10/.test(await H.getByTestId('comments-counter').innerText()), await H.getByTestId('comments-counter').innerText())
await addComment(H, 0, 'to remove')
await H.getByTestId('comment-remove-0-0').click()
rec('a comment can be taken back before sending', (await slotComments(H, 0)) === 0 && /2 of 10/.test(await H.getByTestId('comments-counter').innerText()), 'removed')
// the limit
for (let i = 0; i < 8; i++) await addComment(H, 2, `extra ${i}`)
const full = await H.getByTestId('comments-counter').innerText()
const addsOff = await H.locator('[data-testid^="comment-add-"]').evaluateAll((els) => els.every((e) => e.disabled))
rec('ten comments is the limit: the counter says so and every Comment button is off', /all 10/.test(full) && addsOff, full)
await shot(H, 'review-comments')
for (let i = 7; i >= 0; i--) await H.getByTestId(`comment-remove-2-${i}`).click()
freshen()
await H.getByTestId('ask-changes').click()
await H.locator('textarea[name=note]').fill('Please see the comments.')
await H.getByTestId('send-changes').click()
await H.waitForURL('**/portal/articles/review?decided=changes')
const stored = JSON.parse(sql(`select comments::text from identity.article_review where "articleId"='${id}'`))
rec('asking for changes stores exactly the two comments, with their paragraph numbers', stored.length === 2 && stored[0].block === 1 && stored[1].block === 3 && stored[0].text === 'Which terraces? Name two of them.', JSON.stringify(stored).slice(0, 120))

// ---- the author sees them beside the right paragraphs
await A.goto(ORIGIN + `/portal/articles/${id}`)
await ready(A)
const order = await A.getByTestId('review-comments').evaluate((el) => [...el.querySelectorAll('.article-prose > *')].map((n) => (n.classList.contains('author-comment') ? 'C:' + n.textContent.slice(0, 90) : 'P:' + n.textContent.slice(0, 12))))
rec('the author sees each comment directly under the paragraph it is about', order.length === 6 && order[1].startsWith('P:Second') && order[2].startsWith('C:') && order[2].includes('Which terraces') && order[3].startsWith('P:Third') && order[5].includes('Give the year'), order.join(' | '))
rec('and the reviewer’s note is shown too', (await A.getByTestId('review-note').count()) === 1, 'note')
await shot(A, 'author-comments')

// ---- history link, then re-send after editing: compared with the version sent before
await A.locator('textarea[name=body]').fill(ORIGINAL.replace('rich in clay', 'rich in sand').replace('Give', 'Give'))
await A.locator('input[name=title]').fill('Terraces of Swat valley')
await A.getByLabel('Topic').selectOption('research')
await A.getByTestId('save-state').filter({ hasText: /^Saved\s/ }).waitFor({ timeout: 20000 })
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
await H.goto(ORIGIN + `/portal/articles/review/${id}`)
const against = await H.getByTestId('changes-against').getAttribute('data-kind')
const d1 = await H.getByTestId('diff').evaluate((el) => ({ ins: [...el.querySelectorAll('ins')].map((x) => x.textContent.replace(/^added:\s*/, '').trim()), del: [...el.querySelectorAll('del')].map((x) => x.textContent.replace(/^removed:\s*/, '').trim()), fields: [...el.querySelectorAll('[data-testid^="diff-field-"]')].map((x) => x.getAttribute('data-testid')), same: el.querySelectorAll('.diff-same').length, srOnly: el.querySelectorAll('.portal-sr-only').length }))
rec('a re-sent draft is compared with the version sent before', against === 'previous' && (await H.getByTestId('changes-switch').count()) === 0, `against=${against}`)
rec('the change view shows the changed words, the title and the topic, and keeps the other paragraphs as context', d1.ins.some((x) => x.includes('sand')) && d1.del.some((x) => x.includes('clay')) && d1.fields.includes('diff-field-title') && d1.fields.includes('diff-field-topic') && d1.same === 3 && d1.srOnly >= 4, JSON.stringify(d1).slice(0, 300))
await shot(H, 'review-changes')
freshen()
await H.getByTestId('approve').click()
await H.waitForURL('**/portal/articles/review?decided=approved')

// ---- a published article edited again: compared with the public copy
await A.goto(ORIGIN + `/portal/articles/${id}`)
await ready(A)
await A.locator('textarea[name=body]').fill(ORIGINAL.replace('rich in clay', 'rich in sand') + '\n\nA brand new closing paragraph added after publication, with its own sentence.')
await A.getByTestId('save-state').filter({ hasText: /^Saved\s/ }).waitFor({ timeout: 20000 })
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
await H.goto(ORIGIN + `/portal/articles/review/${id}`)
const d2 = await H.getByTestId('diff').evaluate((el) => ({ added: [...el.querySelectorAll('[data-kind=add]')].map((x) => x.textContent), mods: el.querySelectorAll('[data-kind=mod]').length }))
const dbv = sql(`select rev||':'||length(body)||':'||replace(left(body,40),E'\\n','|') from identity.article_version where "articleId"='${id}' order by rev`).replace(/\n/g, ' ; ')
rec('an edit of a published article is compared with the public copy, and a brand-new paragraph shows as added', (await H.getByTestId('changes-against').getAttribute('data-kind')) === 'published' && (await H.getByTestId('changes-switch').count()) === 0 && d2.added.length === 1 && d2.added[0].includes('brand new closing') && d2.mods === 0, JSON.stringify(d2).slice(0, 200) + ' | versions ' + dbv)
// return it, change again, re-send: both comparisons are offered
await H.getByTestId('ask-changes').count()
freshen()
await H.getByTestId('ask-changes').click()
await H.locator('textarea[name=note]').fill('Shorten the closing paragraph.')
await H.getByTestId('send-changes').click()
await H.waitForURL('**/portal/articles/review?decided=changes')
await A.goto(ORIGIN + `/portal/articles/${id}`)
await ready(A)
await A.locator('textarea[name=body]').fill(ORIGINAL.replace('rich in clay', 'rich in sand') + '\n\nA shorter closing paragraph.')
await A.getByTestId('save-state').filter({ hasText: /^Saved\s/ }).waitFor({ timeout: 20000 })
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
await H.goto(ORIGIN + `/portal/articles/review/${id}`)
const k1 = await H.getByTestId('changes-against').getAttribute('data-kind')
await H.getByTestId('changes-switch').click()
await H.waitForURL('**against=*')
const k2 = await H.getByTestId('changes-against').getAttribute('data-kind')
rec('when the public copy and the previous version differ, both are offered and the link switches between them', k1 === 'published' && k2 === 'previous' && (await H.getByTestId('changes-switch').count()) === 1, `${k1} -> ${k2}`)
await shot(H, 'review-switch')

// ---- history for the author only
await A.goto(ORIGIN + `/portal/articles/${id}`)
await ready(A)
await A.getByTestId('history-link').click()
await A.waitForURL('**/history')
const vers = await A.locator('[data-testid^="version-"]').count()
const revs = await A.getByTestId('reviews').locator('li').count()
rec('the history lists the versions sent and the decisions, with comment counts', vers >= 4 && revs === 3 && (await A.getByTestId('reviews').innerText()).includes('2 comments') && (await A.getByTestId('reviews').innerText()).includes('Approved'), `versions=${vers} reviews=${revs}`)
const cmp = await A.getByTestId('history-compare').evaluate((el) => ({ ins: el.querySelectorAll('ins').length, del: el.querySelectorAll('del').length, text: el.innerText.slice(0, 1800), html: [...el.querySelectorAll('ins,del')].map((x) => x.tagName + ':' + x.textContent.slice(0, 90)) }))
rec('the newest version is compared with the one before it', cmp.ins >= 1 && cmp.del >= 1, JSON.stringify(cmp).slice(0, 2600) + ' | versions ' + sql(`select rev||':'||length(body)||':'||replace(right(body,50),E'\\n','|') from identity.article_version where "articleId"='${id}' order by rev`).replace(/\n/g, ' ; '))
await A.getByTestId('version-draft').count().then(() => {})
await shot(A, 'history')
await A.locator('[data-testid^="version-"] a').last().click()
await A.waitForURL('**rev=*')
rec('the first version says nothing came before it', (await A.getByTestId('history-first').count()) === 1, 'first')
const other = await O.goto(ORIGIN + `/portal/articles/${id}/history`)
rec('another author gets not found for someone else’s history', other.status() === 404, `status ${other.status()}`)
const bad = await A.goto(ORIGIN + `/portal/articles/not-an-id/history`)
rec('and a bad id is not found', bad.status() === 404, `status ${bad.status()}`)

// ---- draft against the last version sent
await A.goto(ORIGIN + `/portal/articles/${id}`)
await ready(A)
await A.getByTestId('withdraw').click()
await A.getByTestId('save-draft').waitFor()
await A.locator('textarea[name=body]').fill(ORIGINAL.replace('rich in clay', 'rich in sand') + '\n\nA shorter closing paragraph, then a draft edit by the author.')
await A.getByTestId('save-state').filter({ hasText: /^Saved\s/ }).waitFor({ timeout: 20000 })
await A.goto(ORIGIN + `/portal/articles/${id}/history?rev=draft`)
rec('the author’s history can compare the current draft with the last version sent', (await A.getByTestId('history-compare').innerText()).includes('current draft') || (await A.getByTestId('history-compare').locator('ins').count()) >= 1, 'draft')

await A.goto(ORIGIN + `/portal/articles/${id}`)
await ready(A)
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')

// ---- phone width
await A.setViewportSize({ width: 390, height: 844 })
await H.setViewportSize({ width: 390, height: 844 })
await A.goto(ORIGIN + `/portal/articles/${id}/history`)
const wide = async (p, name) => { const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })); await shot(p, name); const off = o.sw <= o.iw ? '' : ' ' + JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1 || e.scrollWidth > e.clientWidth + 1).slice(0, 8).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 30)}[${e.getAttribute('data-testid') ?? ''}]`))); rec(`phone width: ${name} does not scroll sideways`, o.sw <= o.iw, `${o.sw} <= ${o.iw}${off}`) }
await wide(A, 'phone-history')
await H.goto(ORIGIN + `/portal/articles/review/${id}`)
await H.getByTestId('comment-add-0').click()
await H.getByTestId('comment-text-0').fill('W'.repeat(200))
await H.getByTestId('comment-save-0').click()
await wide(H, 'phone-review-comment')
rec('no browser console errors or page errors during the run', problems.length === 0, problems.slice(0, 5).join(' | ') || 'none')
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
