/**
 * FP-32: an Urdu article through the whole flow in a real browser: write, send, comment and ask for changes, edit, send again, and look at
 * the editor, the author's comments, the history and the head's "what changed", at desktop and phone width. Everything is Sample.
 * Besides screenshots it checks, by computed style, that every piece of Urdu text is right-to-left and starts at the right-hand edge, and that
 * nothing makes the page scroll sideways. Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, TAG.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, SHOTS, TAG = 'run' } = process.env
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
const freshen = () => sql(`update identity.session_assurance set "verifiedAt" = now()`)
fs.mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch()
const findings = []
const problems = []
const rec = (id, ok, note) => { findings.push({ id, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'} ${id}: ${note}`) }

async function person(ip, label) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1280, height: 1000 } })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  p.on('console', (m) => { if (m.type() === 'error') problems.push(`${label} console: ${m.text().slice(0, 300)} @ ${p.url().replace(ORIGIN, '')}`) })
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 300)}`))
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
const ready = (p) => p.locator('form.portal-article-form[data-ready=true]').waitFor()
const settle = async (p) => { await p.waitForLoadState('load').catch(() => {}); await new Promise((r) => setTimeout(r, 900)) }
async function waitSaved(p) { const t = Date.now(); while (Date.now() - t < 20000) { if ((await p.getByTestId('save-state').getAttribute('data-state')) === 'saved') return true; await new Promise((r) => setTimeout(r, 300)) } return false }

/** Every text-bearing element in scope that contains Arabic-script letters: is it right-to-left, does its first line start at the right-hand edge, does the page scroll sideways? */
async function urduCheck(p, name, scope = 'main') {
  const r = await p.evaluate((scope) => {
    const root = document.querySelector(scope) || document.body
    const arabic = /[؀-ۿ]/
    const bad = []
    let seen = 0
    for (const e of root.querySelectorAll('p, li, h1, h2, h3, blockquote, dd, th, td, a, ins, del, span.review-comment-text, .author-comment, textarea, input[type=text]')) {
      const text = e.matches('textarea, input') ? e.value : [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')
      if (!arabic.test(text)) continue
      seen++
      const cs = getComputedStyle(e)
      let edge = null
      const rect = e.getBoundingClientRect()
      // Where the first line starts is only meaningful for block text; an inline mark (ins, del, a) can sit mid-line.
      if (e.matches('p, li, h1, h2, h3, blockquote, dd, th, td')) {
        const tn = [...e.childNodes].find((n) => n.nodeType === 3 && arabic.test(n.textContent))
        if (tn) { const rg = document.createRange(); rg.setStart(tn, 0); rg.setEnd(tn, 1); const cr = rg.getBoundingClientRect(); edge = Math.round(rect.right - parseFloat(cs.paddingRight || 0) - cr.right) }
      }
      const startsRight = edge === null ? null : edge <= 12
      const ok = cs.direction === 'rtl' && startsRight !== false
      if (!ok) bad.push({ tag: e.tagName.toLowerCase() + '.' + String(e.className).slice(0, 30), dir: cs.direction, gapFromRight: edge, text: text.trim().slice(0, 30) })
    }
    const d = document.documentElement
    return { seen, bad: bad.slice(0, 8), badCount: bad.length, over: d.scrollWidth - d.clientWidth }
  }, scope)
  rec(`urdu ${name}`, r.seen > 0 && r.badCount === 0 && r.over <= 0, `${r.seen} Urdu elements, ${r.badCount} not right-to-left or not at the right edge, sideways overflow ${r.over}px${r.badCount ? ' ' + JSON.stringify(r.bad) : ''}`)
  return r
}
async function shots(p, name) {
  for (const [w, h, tag] of [[1280, 1000, 'desktop'], [390, 844, 'phone']]) {
    await p.setViewportSize({ width: w, height: h })
    await new Promise((r) => setTimeout(r, 300))
    await p.screenshot({ path: `${SHOTS}/${TAG}-${name}-${tag}.png`, fullPage: true, caret: 'initial' })
    if (tag === 'phone') await urduCheck(p, `${name} (phone)`)
  }
  await p.setViewportSize({ width: 1280, height: 1000 })
  await urduCheck(p, `${name} (desktop)`)
}

const TITLE = 'وادیٔ سوات کے چشموں کا پانی'
const SUMMARY = 'اس نمونہ مضمون میں وادیٔ سوات کے چشموں اور ان کے پانی کی سطح کا مختصر جائزہ پیش کیا گیا ہے۔'
const BODY = [
  '## چشموں کا جائزہ',
  'یہ نمونہ مضمون ہے۔ وادیٔ سوات کے بالائی علاقوں میں چشمے صدیوں سے کھیتوں اور گاؤں کو پانی فراہم کرتے ہیں، اور لوگ انہی پر بھروسا کرتے ہیں۔',
  'ہم نے مارچ اور جون میں تین چشموں کا پانی ناپا۔ **جون میں پانی کی مقدار کم** تھی، مگر پانی کا pH 7.2 رہا اور وہ پینے کے قابل تھا۔ مزید تفصیل [رپورٹ](https://example.com/report) میں ہے۔',
  '- پہلا چشمہ: مارچ میں زیادہ بہاؤ\n- دوسرا چشمہ: جون میں کم بہاؤ\n- تیسرا چشمہ: سال بھر مستحکم',
  '> پانی زندگی ہے، اور چشمے اس کی امانت۔',
  'آخر میں ہم تجویز کرتے ہیں کہ ہر سال اسی موسم میں دوبارہ پیمائش کی جائے تاکہ تبدیلی کا اندازہ لگایا جا سکے۔',
].join('\n\n')

const A = await person('203.0.113.232', 'author')
await enrol(A, 'judge.faculty.physics@example.invalid')
const H = await person('203.0.113.233', 'head')
await enrol(H, 'judge.head.physics@example.invalid')

// ---- 1. the author writes it in Urdu
await A.goto(ORIGIN + '/portal/articles/new'); await ready(A)
await A.getByLabel('Language').selectOption('ur')
await A.getByLabel('Topic').selectOption('environment')
await A.locator('input[name=title]').fill(TITLE)
await A.locator('textarea[name=summary]').fill(SUMMARY)
await A.locator('textarea[name=body]').fill(BODY)
rec('editor: saves by itself', await waitSaved(A), 'save state reached "saved"')
await shots(A, '1-editor-write')
await A.getByTestId('tab-preview').click(); await settle(A)
await shots(A, '2-editor-preview')
await A.getByTestId('tab-write').click()
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')
const id = sql(`select id from identity.article where title = '${TITLE}'`)
rec('send: the Urdu article is waiting for review', sql(`select status from identity.article where id = '${id}'`) === 'submitted', id)
await settle(A); await shots(A, '3-author-list')

// ---- 2. the head reads it, comments (one Urdu, one English) and asks for changes
await H.goto(ORIGIN + `/portal/articles/review/${id}`); await settle(H)
await shots(H, '4-review-first')
await H.getByTestId('comment-add-2').click()
await H.getByTestId('comment-text-2').fill('براہ کرم دونوں چشموں کے نام لکھیں۔')
await shots(H, '5-review-comment-form')
await H.getByTestId('comment-save-2').click()
await H.getByTestId('comment-add-4').click()
await H.getByTestId('comment-text-4').fill('Please check the spelling of this line.')
await H.getByTestId('comment-save-4').click()
await shots(H, '6-review-with-comments')
freshen()
await H.getByTestId('ask-changes').click()
await H.locator('textarea[name=note]').fill('براہ کرم دوسرے پیراگراف میں چشموں کے نام شامل کریں۔ Thank you.')
await H.getByTestId('send-changes').click()
await H.waitForURL('**/portal/articles/review**', { timeout: 30000 })
rec('review: changes asked for', sql(`select status from identity.article where id = '${id}'`) === 'draft', 'back with the author')

// ---- 3. the author sees the comments, edits, sends again
await A.goto(ORIGIN + `/portal/articles/${id}`); await ready(A); await settle(A)
await shots(A, '7-author-sees-comments')
const punct = await A.evaluate(() => { const e = [...document.querySelectorAll('[data-testid^=author-comment-] span')].find((x) => /^Please/.test(x.textContent)); if (!e) return null; const cs = getComputedStyle(e); const r = document.createRange(); r.selectNodeContents(e.firstChild); const last = document.createRange(); last.setStart(e.firstChild, e.firstChild.length - 1); last.setEnd(e.firstChild, e.firstChild.length); const first = document.createRange(); first.setStart(e.firstChild, 0); first.setEnd(e.firstChild, 1); return { direction: cs.direction, fullStopLeftOfFirstLetter: last.getBoundingClientRect().left < first.getBoundingClientRect().left } })
rec('author sees an English comment with its full stop at the end of the sentence', !!punct && punct.direction === 'ltr' && !punct.fullStopLeftOfFirstLetter, JSON.stringify(punct))
const ta = A.locator('textarea[name=body]')
const old = await ta.inputValue()
await ta.fill(old.replace('جون میں کم بہاؤ', 'جون میں بہت کم بہاؤ').replace('ہر سال اسی موسم', 'ہر سال اسی موسم میں اور دوسرے علاقوں میں'))
rec('edit: saves by itself', await waitSaved(A), 'saved after the edit')
await A.getByTestId('submit-article').click()
await A.waitForURL('**/portal/articles?sent=1')

// ---- 4. the head sees what changed; the author sees the history
await H.goto(ORIGIN + `/portal/articles/review/${id}`); await settle(H)
rec('what changed: shows the added words', (await H.locator('ins.diff-add').count()) > 0, `${await H.locator('ins.diff-add').count()} added, ${await H.locator('del.diff-del').count()} removed (the edit only adds words)`)
await shots(H, '8-what-changed')
await A.goto(ORIGIN + `/portal/articles/${id}/history`); await settle(A)
await shots(A, '9-history')

fs.writeFileSync(OUT, JSON.stringify({ tag: TAG, findings, problems }, null, 2))
console.log(`${TAG}: ${findings.filter((f) => f.ok).length}/${findings.length} checks pass; page errors: ${problems.length}`)
for (const x of problems.slice(0, 6)) console.log('  ' + x)
await browser.close()
