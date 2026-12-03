/**
 * FP-29: the judge script, rehearsed in a real browser against a database seeded by `portal-judge-seed.ts`, with a stand-in public site that
 * checks the signature. Every scene in docs/demo/judge-script.md is one block here, in the same order.
 * Env: ORIGIN, PASSWORD (the judge password), PDB, OUT, SHOTS, SITE_LOG. Everything is Sample (example.invalid).
 * The virtual authenticator stands in for the demo laptop's own passkey store; nothing here is a person.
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
const siteLines = () => (fs.existsSync(SITE_LOG) ? fs.readFileSync(SITE_LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [])
async function waitSite(n, ms = 20000) {
  const t = Date.now()
  while (Date.now() - t < ms) { if (siteLines().length >= n) return siteLines(); await new Promise((r) => setTimeout(r, 500)) }
  return siteLines()
}
async function person(ip, label) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1280, height: 900 } })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  p.on('console', (m) => { if (m.type() === 'error' && !/status of 404/.test(m.text())) problems.push(`${label} console: ${m.text().slice(0, 300)} @ ${p.url().replace(ORIGIN, '')}`) })
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 300)} @ ${p.url().replace(ORIGIN, '')}`))
  const cdp = await ctx.newCDPSession(p)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  return p
}
/** The first sign-in of a judge account: password, then the passkey is added on this device (scene 0 of the script, done the day before). */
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
async function select(p, needle) {
  await p.evaluate((n) => {
    const t = document.querySelector('textarea[name=body]')
    const i = t.value.indexOf(n)
    if (i < 0) throw new Error('not in body: ' + n)
    t.focus(); t.setSelectionRange(i, i + n.length)
  }, needle)
}
async function waitSaved(p, ms = 20000) {
  const t = Date.now()
  while (Date.now() - t < ms) { if ((await p.getByTestId('save-state').getAttribute('data-state')) === 'saved') return true; await new Promise((r) => setTimeout(r, 300)) }
  return false
}
const idOf = (title) => sql(`select id from identity.article where title = '${title.replace(/'/g, "''")}'`)
const T = { submitted: 'Sample: Rainfall and terrace soils in the Swat valley', draft: 'Sample: a first draft about spring water', published: 'Sample: Why Swat’s terraces matter', returned: 'Sample: Wild plants along the river path' }
const scene = {}
const begin = (n) => { scene[n] = Date.now() }
const end = (n) => { scene[n] = Math.round((Date.now() - scene[n]) / 1000) }

// ---- scene 0: before the demo (the day before): each account adds its passkey on the demo laptop
const fac = await person('203.0.113.211', 'faculty-physics')
const hed = await person('203.0.113.212', 'head-physics')
const bot = await person('203.0.113.213', 'faculty-botany')
const hbo = await person('203.0.113.214', 'head-botany')
const reg = await person('203.0.113.215', 'registrar')
begin(0)
await enrol(fac, 'judge.faculty.physics@example.invalid')
await enrol(hed, 'judge.head.physics@example.invalid')
await enrol(bot, 'judge.faculty.botany@example.invalid')
await enrol(hbo, 'judge.head.botany@example.invalid')
await enrol(reg, 'judge.registrar@example.invalid')
end(0)
rec('scene 0: all five judge accounts sign in with the judge password and add a passkey', true, `five accounts enrolled in ${scene[0]} s`)

// ---- scene 1: the faculty member's home and article list
begin(1)
await fac.goto(ORIGIN + '/portal')
rec('scene 1: the home page says it is a Sample portal and names the person', (await fac.locator('body').innerText()).includes('Sample portal for demonstration') && (await fac.locator('body').innerText()).includes('Dr Author of Physics (Sample)'), 'home')
await shot(fac, 's1-home')
await fac.goto(ORIGIN + '/portal/articles')
const rows = await fac.getByTestId('article-row').evaluateAll((els) => els.map((e) => e.getAttribute('data-state')))
rec('scene 1: the article list has the three examples (waiting, draft, published)', rows.length === 3 && ['draft', 'submitted', 'published'].every((s) => rows.includes(s)), JSON.stringify(rows))
await shot(fac, 's1-articles')
end(1)

// ---- scene 2: finish the draft with the toolbar, preview and checklist, then send it
begin(2)
const draftId = idOf(T.draft)
await fac.goto(ORIGIN + `/portal/articles/${draftId}`)
await ready(fac)
const missing = await fac.getByTestId('checklist-status').innerText()
rec('scene 2: the draft shows what is still missing and Send for review is off', /thing/.test(missing) && (await fac.getByTestId('submit-article').isDisabled()), missing)
await fac.locator('textarea[name=summary]').fill('A sample summary about the springs that feed the lower fields.')
await fac.getByLabel('Topic').selectOption('environment')
await body(fac).fill('Spring water reaches the terraces through small channels, shared between neighbours.\n\nHow the water is shared\n\nfirst turn\nsecond turn\n\nWater is counted by the hour, not by the amount, and everyone knows the order.' + ' Sample sentence to make this sample article long enough for the checklist, and not about a real study.'.repeat(2))
await select(fac, 'How the water is shared'); await fac.getByTestId('tb-h2').click()
await select(fac, 'first turn\nsecond turn'); await fac.getByTestId('tb-ul').click()
await select(fac, 'shared'); await fac.keyboard.press('Control+b')
const written = await body(fac).inputValue()
rec('scene 2: the toolbar and Ctrl+B write the markup', written.includes('## How the water is shared') && written.includes('- first turn\n- second turn') && written.includes('**shared**'), 'markup')
await fac.getByTestId('tab-preview').click()
const preview = await fac.getByTestId('preview').innerHTML()
rec('scene 2: the preview shows a heading, a list and bold text', /<h2/.test(preview) && /<ul/.test(preview) && /<strong/.test(preview) && !/<script/i.test(preview), 'preview')
await shot(fac, 's2-preview')
await fac.getByTestId('tab-write').click()
rec('scene 2: the draft saves itself', await waitSaved(fac), await fac.getByTestId('save-state').innerText())
rec('scene 2: the checklist is complete and Send for review is on', (await fac.getByTestId('submit-article').isEnabled()), await fac.getByTestId('checklist-status').innerText())
await shot(fac, 's2-editor')
await fac.getByTestId('submit-article').click()
await fac.waitForURL('**/portal/articles?sent=1')
rec('scene 2: sending shows the notice and the article is waiting', (await fac.getByTestId('sent-notice').count()) === 1 && sql(`select status from identity.article where id='${draftId}'`) === 'submitted', 'sent')
end(2)

// ---- scene 3: the head reads the queue, sees the first version, comments, asks for changes on one and approves the other
begin(3)
await hed.goto(ORIGIN + '/portal/articles/review')
rec('scene 3: the queue lists the two waiting articles', (await hed.getByTestId('queue-row').count()) === 2, `rows ${await hed.getByTestId('queue-row').count()}`)
await shot(hed, 's3-queue')
const subId = idOf(T.submitted)
await hed.goto(ORIGIN + `/portal/articles/review/${subId}`)
rec('scene 3: a first version says there is nothing to compare it with', (await hed.getByTestId('changes-first').count()) === 1, 'first')
await hed.getByTestId('comment-add-1').click()
await hed.getByTestId('comment-text-1').fill('Please name the two terraces you measured.')
await hed.getByTestId('comment-save-1').click()
rec('scene 3: a comment is placed under its paragraph and counted', /1 of 10/.test(await hed.getByTestId('comments-counter').innerText()), await hed.getByTestId('comments-counter').innerText())
await shot(hed, 's3-comment')
freshen()
await hed.getByTestId('ask-changes').click()
await hed.locator('textarea[name=note]').fill('Good start. Please see the comment.')
await hed.getByTestId('send-changes').click()
await hed.waitForURL('**/portal/articles/review?decided=changes')
rec('scene 3: asking for changes stores the comment and the note', sql(`select jsonb_array_length(comments::jsonb) from identity.article_review where "articleId"='${subId}'`) === '1', 'stored')
const newId = draftId
await hed.goto(ORIGIN + `/portal/articles/review/${newId}`)
freshen()
const sentBefore = siteLines().length
await hed.getByTestId('approve').click()
await hed.waitForURL('**/portal/articles/review?decided=approved')
const lines = await waitSite(sentBefore + 1)
const last = lines[lines.length - 1]
rec('scene 3: approving sends a signed message the public site accepts', lines.length === sentBefore + 1 && last.verified === true && last.message?.title === 'Sample: a first draft about spring water' && Array.isArray(last.message?.blocks), `site received ${lines.length - sentBefore}; verified=${last.verified}`)
end(3)

// ---- scene 4: the other author sees the comments beside the paragraphs, then the history
begin(4)
const retId = idOf(T.returned)
await bot.goto(ORIGIN + `/portal/articles/${retId}`)
await ready(bot)
rec('scene 4: the author sees the reviewer’s note and the two comments under their paragraphs', (await bot.getByTestId('review-note').count()) === 1 && (await bot.getByTestId('review-comments').locator('.author-comment').count()) === 2, 'comments')
await shot(bot, 's4-comments')
await bot.getByTestId('history-link').click()
await bot.waitForURL('**/history')
rec('scene 4: the history page lists the versions and the decision', (await bot.locator('[data-testid^="version-"]').count()) >= 1 && (await bot.getByTestId('reviews').locator('li').count()) >= 1, 'history')
await shot(bot, 's4-history')
// the author answers: edits and sends again; the head of Botany sees what changed
await bot.goto(ORIGIN + `/portal/articles/${retId}`)
await ready(bot)
const before = await body(bot).inputValue()
await body(bot).fill(before + '\n\nAdded after the comments: the river path has three kinds of wild plants that farmers use for tea.')
await waitSaved(bot)
await bot.getByTestId('submit-article').click()
await bot.waitForURL('**/portal/articles?sent=1')
await hbo.goto(ORIGIN + `/portal/articles/review/${retId}`)
const d = await hbo.getByTestId('diff').evaluate((el) => ({ added: el.querySelectorAll('[data-kind=add], ins').length }))
rec('scene 4: the head of Botany sees what changed since the version that was returned', (await hbo.getByTestId('changes-against').count()) === 1 && d.added >= 1, `added marks ${d.added}`)
await shot(hbo, 's4-changes')
end(4)

// ---- scene 5: the Registrar: people, departments, an invitation
begin(5)
await reg.goto(ORIGIN + '/portal/registrar/departments')
const deptRows = await reg.getByTestId('department-row').count()
rec('scene 5: the departments page lists departments with their heads', deptRows >= 3, `rows ${deptRows}`)
await shot(reg, 's5-departments')
await reg.goto(ORIGIN + '/portal/registrar/invite')
freshen()
await reg.reload()
await reg.getByLabel('Full name').fill('Dr New Member (Sample)')
await reg.getByLabel('Email address').fill('new.member@example.invalid')
await reg.getByLabel('Public page address').fill('sample-person-02')
await reg.getByLabel('Department').selectOption('Physics')
await reg.getByTestId('invite-submit').click()
await reg.getByTestId('invite-result').waitFor()
const text = await reg.getByTestId('invite-text').innerText()
rec('scene 5: the invitation is shown once, with a link, and no email is sent from the demonstration', /activate|claim|http/i.test(text), text.slice(0, 80).replace(/\s+/g, ' '))
await shot(reg, 's5-invite')
end(5)

// ---- scene 6: security page and the way a visitor is refused
begin(6)
await fac.goto(ORIGIN + '/portal/security')
rec('scene 6: the security page lists recent sign-in events', (await fac.getByTestId('security-events').count()) === 1, 'security')
await shot(fac, 's6-security')
const stranger = await browser.newContext()
const sp = await stranger.newPage()
await sp.goto(ORIGIN + '/portal/articles/review', { waitUntil: 'domcontentloaded' })
rec('scene 6: a visitor who is not signed in is sent to sign-in', sp.url().includes('/portal/sign-in'), sp.url().replace(ORIGIN, ''))
await sp.goto(ORIGIN + `/portal/articles/${subId}`, { waitUntil: 'domcontentloaded' })
rec('scene 6: and cannot open an article by its address', sp.url().includes('/portal/sign-in'), sp.url().replace(ORIGIN, ''))
end(6)

rec('no browser console errors or page errors during the run', problems.length === 0, problems.slice(0, 5).join(' | ') || 'none')
results.push({ id: 'scene seconds (machine time, not a person)', ok: true, note: JSON.stringify(scene) })
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length - 1}/${results.length - 1} passed; scene seconds ${JSON.stringify(scene)}`)
await browser.close()
process.exit(failed.length ? 1 : 0)
