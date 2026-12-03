/**
 * FP-28: the rich article editor and its output, in a real browser, against a stand-in public site that checks the signature.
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

// ---- the editor on a new article
const au = await person('203.0.113.191', 'author')
const A = au.p
await enrol(A, 'demo.faculty.physics@example.invalid')
await A.goto(ORIGIN + '/portal/articles/new')
await ready(A)
rec('a new article shows a checklist with four things missing and Send for review off', (await A.getByTestId('checklist-status').innerText()).includes('4 things') && (await A.getByTestId('submit-article').isDisabled()), await A.getByTestId('checklist-status').innerText())
await shot(A, 'editor-empty')
await A.locator('input[name=title]').fill('Soil and water in Swat')
await A.locator('textarea[name=summary]').fill('A sample summary about the valley.')
await A.getByLabel('Topic').selectOption('environment')
await body(A).fill('Intro paragraph about soil and water.\n\nHeading line\n\nitem one\nitem two\n\nQuote line\n\nlinked words here')
rec('the checklist counts down as fields are filled; text is still too short', (await A.getByTestId('checklist-status').innerText()).includes('1 thing is') && (await A.getByTestId('check-body').getAttribute('data-done')) === 'false', await A.getByTestId('checklist-status').innerText())

// toolbar and shortcuts
await select(A, 'Heading line'); await A.getByTestId('tb-h2').click()
await select(A, 'item one\nitem two'); await A.getByTestId('tb-ul').click()
await select(A, 'Quote line'); await A.getByTestId('tb-quote').click()
await select(A, 'soil'); await A.keyboard.press('Control+b')
await select(A, 'water'); await A.keyboard.press('Control+i')
let t = await bodyText(A)
rec('toolbar and Ctrl+B / Ctrl+I write heading, list, quote, bold and italic markup', t.includes('\n## Heading line\n') && t.includes('- item one\n- item two') && t.includes('> Quote line') && t.includes('**soil**') && t.includes('*water*'), JSON.stringify(t.slice(0, 120)))
await select(A, 'linked words'); await A.getByTestId('tb-link').click()
await A.getByTestId('link-href').fill('javascript:alert(1)')
await A.getByTestId('link-apply').click()
const refused = (await A.getByTestId('link-error').count()) === 1
await A.getByTestId('link-href').fill('https://example.org/soil')
await A.getByTestId('link-apply').click()
t = await bodyText(A)
rec('a link needs a safe address: javascript: is refused, https is added around the selection', refused && t.includes('[linked words](https://example.org/soil)'), `refused=${refused}`)
await shot(A, 'editor-written')

// preview
await A.getByTestId('tab-preview').click()
const pv = A.getByTestId('preview')
const facts = await pv.evaluate((el) => ({
  h3: [...el.querySelectorAll('h3')].map((x) => x.textContent), strong: [...el.querySelectorAll('strong')].map((x) => x.textContent), em: [...el.querySelectorAll('em')].map((x) => x.textContent),
  li: el.querySelectorAll('ul li').length, quote: el.querySelectorAll('blockquote').length,
  a: [...el.querySelectorAll('a')].map((x) => ({ href: x.getAttribute('href'), rel: x.getAttribute('rel'), text: x.textContent })),
}))
rec('the preview shows the heading, bold, italic, list, quote and a safe link', facts.h3.includes('Heading line') && facts.strong.includes('soil') && facts.em.includes('water') && facts.li === 2 && facts.quote === 1 && facts.a.length === 1 && facts.a[0].href === 'https://example.org/soil' && /nofollow/.test(facts.a[0].rel) && /noopener/.test(facts.a[0].rel), JSON.stringify(facts))
await shot(A, 'editor-preview')
await A.getByTestId('tab-write').click()
rec('stats and outline follow the text', /\d+ words/.test(await A.getByTestId('stat-words').innerText()) && (await A.getByTestId('stat-minutes').innerText()) === '1 min read' && (await A.getByTestId('outline').innerText()).includes('Heading line'), `${await A.getByTestId('stat-words').innerText()}`)

// raw HTML stays text
await body(A).fill(t + '\n\n<script>window.__x = 1</script> <img src=x onerror="window.__y = 1"> [bad](javascript:window.__z=1)')
await A.getByTestId('tab-preview').click()
const ptext = await pv.innerText()
const executed = await A.evaluate(() => ({ x: window.__x, y: window.__y, z: window.__z }))
const hasScript = await pv.evaluate((el) => el.querySelectorAll('script, img, iframe').length + [...el.querySelectorAll('a')].filter((a) => /^javascript:/i.test(a.getAttribute('href') || '')).length)
rec('raw HTML and a javascript: link show as typed text and run nothing', ptext.includes('<script>window.__x = 1</script>') && executed.x === undefined && executed.y === undefined && executed.z === undefined && hasScript === 0, JSON.stringify(executed))
await A.getByTestId('tab-write').click()

// checklist ready, autosave, reload
await body(A).fill(t + LONGER)
rec('the checklist is ready and Send for review is on', (await A.getByTestId('checklist').getAttribute('data-ready')) === 'true' && (await A.getByTestId('submit-article').isEnabled()), await A.getByTestId('checklist-status').innerText())
const saved = await waitSaved(A)
const id1 = uuid(A.url())
rec('autosave saves the draft by itself, and the address becomes the article’s', saved && !!id1 && sql(`select title from identity.article where id='${id1}'`) === 'Soil and water in Swat', `state=${await state(A)} id=${!!id1}`)
await shot(A, 'editor-saved')
await A.reload()
rec('after a reload the text, topic and title are back', (await bodyText(A)).includes('**soil**') && (await A.getByLabel('Topic').inputValue()) === 'environment' && (await A.locator('input[name=title]').inputValue()) === 'Soil and water in Swat', 'restored')

// leaving with unsaved changes; save races
let dlg = null
A.once('dialog', async (d) => { dlg = `${d.type()}: ${d.message()}`; await d.dismiss() })
await A.locator('textarea[name=summary]').fill('A sample summary about the valley, edited.')
await A.getByRole('link', { name: 'Back to your articles' }).click()
rec('leaving with unsaved changes asks first, and Keep editing stays on the page', /confirm: .*not saved/.test(dlg ?? '') && A.url().includes('/portal/articles/' + id1), String(dlg))
await waitSaved(A)
await A.locator('input[name=title]').fill('Soil and water in Swat, revised')
await A.getByTestId('save-draft').click()
await A.locator('input[name=title]').fill('Soil and water in Swat, revised again')
await waitSaved(A)
rec('typing during a manual save is not lost, and no save collides with another', sql(`select title from identity.article where id='${id1}'`) === 'Soil and water in Swat, revised again' && (await state(A)) === 'saved', `${sql(`select title||' rev '||rev from identity.article where id='${id1}'`)}`)

// another window
const A2 = await au.ctx.newPage()
A2.setDefaultNavigationTimeout(120000)
await A2.goto(ORIGIN + `/portal/articles/${id1}`)
await ready(A2)
await A2.locator('input[name=title]').fill('Changed in the other window')
await waitSaved(A2)
await A.locator('textarea[name=summary]').fill('Typed in the first window after the other one saved.')
await A.getByTestId('save-state').filter({ hasText: 'changed in another window' }).waitFor({ timeout: 20000 })
rec('a second window that saved first stops the first from overwriting it, and the typed text stays', (await A.locator('textarea[name=summary]').inputValue()).includes('first window') && sql(`select title from identity.article where id='${id1}'`) === 'Changed in the other window' && (await A.getByTestId('submit-article').isDisabled()), 'stale message shown')
await shot(A, 'editor-conflict')
await A2.close()

// ---- an article sent through and approved: the block tree reaches the site
const MARK = '## Why soil matters\n\nSoil holds **water** and *life*. Read the [report](https://example.org/report).\n\n- terraces\n- springs\n\n1. measure\n2. record\n\n> Water is the valley\'s memory.\n\n' + 'Sample sentence about the valley and its rivers, long enough for the checklist. '.repeat(4)
await A.goto(ORIGIN + '/portal/articles/new')
await ready(A)
await A.locator('input[name=title]').fill('Why soil matters')
await A.locator('textarea[name=summary]').fill('A sample summary about soil.')
await A.getByLabel('Topic').selectOption('research')
await body(A).fill(MARK)
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
const id2 = sql(`select id from identity.article where title='Why soil matters'`)
const hd = await person('203.0.113.193', 'head')
const H = hd.p
await enrol(H, 'demo.head.physics@example.invalid')
await H.goto(ORIGIN + `/portal/articles/review/${id2}`)
const read = await H.getByTestId('article-body').evaluate((el) => ({ h3: [...el.querySelectorAll('h3')].map((x) => x.textContent), strong: el.querySelectorAll('strong').length, em: el.querySelectorAll('em').length, ul: el.querySelectorAll('ul li').length, ol: el.querySelectorAll('ol li').length, quote: el.querySelectorAll('blockquote').length, a: el.querySelectorAll('a[href="https://example.org/report"]').length }))
const meta = await H.locator('body').innerText()
rec('the reviewer reads it formatted, with the topic and the length', read.h3.includes('Why soil matters') && read.strong === 1 && read.em === 1 && read.ul === 2 && read.ol === 2 && read.quote === 1 && read.a === 1 && /Topic\s+Research/.test(meta) && /\d+ words/.test(meta), JSON.stringify(read))
await shot(H, 'reviewer-formatted')
freshen()
await H.getByTestId('approve').click()
await H.waitForURL('**/portal/articles/review?decided=approved')
const got = await waitSite(1)
const m = got[0]?.message
const types = (m?.blocks ?? []).map((b) => b.type).join(',')
rec('the stand-in site receives a signed message with the block tree, topic and reading time', got.length === 1 && got[0].verified && m?.kind === 'article' && types === 'h2,p,ul,ol,quote,p' && m?.topic === 'research' && m?.readingMinutes === 1 && !('html' in m), `types=${types} topic=${m?.topic} min=${m?.readingMinutes}`)
rec('the link in the tree is the safe address, with no markup anywhere in the blocks', JSON.stringify(m?.blocks).includes('"href":"https://example.org/report"') && !/<[a-z]/i.test(JSON.stringify(m?.blocks)), 'blocks checked')
rec('approval froze the same tree in the database', sql(`select jsonb_array_length(blocks)||':'||"readingMinutes"||':'||topic from identity.article_published where "articleId"='${id2}'`) === '6:1:research', sql(`select jsonb_array_length(blocks)||':'||"readingMinutes"||':'||topic from identity.article_published where "articleId"='${id2}'`))
rec('the submission was kept as a version', sql(`select count(*) from identity.article_version where "articleId"='${id2}'`) === '1', 'article_version')

// ---- Urdu
await A.goto(ORIGIN + '/portal/articles/new')
await ready(A)
await A.getByLabel('Language').selectOption('ur')
await A.locator('input[name=title]').fill('سوات کی مٹی')
await body(A).fill('## وادی\n\nمٹی اور **پانی** کے بارے میں نمونہ متن۔')
await A.getByTestId('tab-preview').click()
const dirs = [await A.locator('input[name=title]').count() ? 'x' : '', await A.getByTestId('preview').getAttribute('dir')]
rec('an Urdu article previews right to left', dirs[1] === 'rtl', `dir=${dirs[1]}`)
await A.getByTestId('tab-write').click()
rec('and the text box is right to left too', (await body(A).getAttribute('dir')) === 'rtl', 'textarea dir')

// ---- phone width
await A.setViewportSize({ width: 390, height: 844 })
await A.goto(ORIGIN + `/portal/articles/${id1}`)
await ready(A)
await A.reload()
await body(A).fill('## ' + 'x'.repeat(150) + '\n\n' + '[' + 'link' + '](https://example.org/' + 'z'.repeat(200) + ')\n\n' + 'y'.repeat(120) + ' ' + MARK)
await A.getByTestId('tab-write').click()
const wideW = async (name) => { const o = await A.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })); await shot(A, name); const off = o.sw <= o.iw ? '' : ' ' + JSON.stringify(await A.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > window.innerWidth + 1 || e.scrollWidth > e.clientWidth + 1).slice(0, 10).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)}[${e.getAttribute('data-testid') ?? ''}] right=${Math.round(e.getBoundingClientRect().right)} sw=${e.scrollWidth} cw=${e.clientWidth}`)))
  rec(`phone width: ${name} does not scroll sideways`, o.sw <= o.iw, `${o.sw} <= ${o.iw}${off}`) }
await wideW('phone-editor-write')
await A.getByTestId('tab-preview').click()
await wideW('phone-editor-preview')
await H.setViewportSize({ width: 390, height: 844 })
await H.goto(ORIGIN + `/portal/articles/review/${id2}`).catch(() => {})
rec('no browser console errors or page errors during the run', problems.length === 0, problems.slice(0, 5).join(' | ') || 'none')
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
await browser.close()
process.exit(failed.length ? 1 : 0)
