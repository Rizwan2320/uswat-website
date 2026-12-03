/**
 * FP-31: accessibility pass over every portal page. axe-core (WCAG 2.0/2.1 A and AA, plus best practice) in a real browser on a production
 * build with the seeded Sample data, as the role that can open each page, at 1280 and 390 px; reflow at 320 px; Tab order and focus rings
 * on the main flows. Env: ORIGIN, PASSWORD, PDB, OUT, SHOTS, AXE (path to axe.min.js), TAG (label for the output file).
 * axe-core is installed outside the repository. A person with a screen reader has not done this.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, OUT, SHOTS, AXE } = process.env
const axeSource = fs.readFileSync(AXE, 'utf8')
const sql = (q) => execFileSync('psql', [PDB, '-tAc', q]).toString().trim()
fs.mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch()
const out = { axe: [], reflow: [], keyboard: [], notCovered: [] }
const problems = []

async function person(ip, label) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': ip }, viewport: { width: 1280, height: 900 } })
  const p = await ctx.newPage()
  p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  p.on('pageerror', (e) => problems.push(`${label} pageerror: ${String(e).slice(0, 200)} @ ${p.url().replace(ORIGIN, '')}`))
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
async function settle(p) {
  // Not 'networkidle': the app keeps a connection open, so it never settles. Wait for the load event, then a short fixed pause for hydration.
  await p.waitForLoadState('load').catch(() => {})
  await new Promise((r) => setTimeout(r, 900))
}
async function axeRun(p) {
  await p.evaluate(axeSource)
  return p.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } })
    const cut = (s) => (s || '').replace(/\s+/g, ' ').slice(0, 170)
    // Contrast axe could not decide (text beside an image, an overlay): work it out by hand from the computed colours.
    const parse = (c) => { const m = (c || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
    const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
    const hand = { checked: 0, failing: [], undetermined: [] }
    for (const v of r.incomplete.filter((x) => x.id === 'color-contrast')) for (const n of v.nodes) {
      const e = document.querySelector(n.target.join(' '))
      if (!e || !(e.innerText || '').trim()) continue
      hand.checked++
      const cs = getComputedStyle(e)
      const fg = parse(cs.color)
      let a = e, bg = null, img = false
      while (a && !bg) { const as = getComputedStyle(a); if (as.backgroundImage !== 'none') img = true; const c = parse(as.backgroundColor); if (c && c.a > 0.99) bg = c; a = a.parentElement }
      if (!fg || !bg || img) { hand.undetermined.push({ target: n.target.join(' '), text: cut(e.innerText).slice(0, 40), why: img ? 'a background image is involved' : 'no opaque background found' }); continue }
      const ratio = (Math.max(lum(fg), lum(bg)) + 0.05) / (Math.min(lum(fg), lum(bg)) + 0.05)
      const px = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700
      const need = px >= 24 || (px >= 18.66 && bold) ? 3 : 4.5
      if (ratio < need) hand.failing.push({ target: n.target.join(' '), text: cut(e.innerText).slice(0, 40), ratio: Math.round(ratio * 100) / 100, need, fg: `${fg.r},${fg.g},${fg.b}`, bg: `${bg.r},${bg.g},${bg.b}`, px })
    }
    return {
      hand,
      violations: r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, first: v.nodes[0] ? { target: v.nodes[0].target.join(' '), html: cut(v.nodes[0].html), why: cut(v.nodes[0].failureSummary) } : null })),
      incomplete: r.incomplete.map((v) => ({ id: v.id, nodes: v.nodes.length })),
    }
  })
}
async function visit(p, role, path, name) {
  if (process.env.ONLY === 'keyboard') return
  for (const width of [1280, 390]) {
    await p.setViewportSize({ width, height: width === 1280 ? 900 : 844 })
    const resp = await p.goto(ORIGIN + path, { waitUntil: 'domcontentloaded' })
    await settle(p)
    const final = p.url().replace(ORIGIN, '')
    const status = resp ? resp.status() : 0
    const res = await axeRun(p)
    out.axe.push({ role, page: name, path, final, status, width, ...res })
    console.log(`${role.padEnd(9)} ${String(width).padStart(4)} ${name.padEnd(28)} ${status} ${final === path ? '' : '-> ' + final} violations=${res.violations.length}${res.violations.length ? ' [' + res.violations.map((v) => v.id + ':' + v.impact).join(', ') + ']' : ''} contrast-by-hand: ${res.hand.checked} checked, ${res.hand.failing.length} fail, ${res.hand.undetermined.length} undetermined`)
  }
  // Reflow: nothing may need sideways scrolling at 320 px.
  await p.setViewportSize({ width: 320, height: 700 })
  await p.goto(ORIGIN + path, { waitUntil: 'domcontentloaded' }); await settle(p)
  const over = await p.evaluate(() => {
    const d = document.documentElement
    const wide = [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > d.clientWidth + 1 && getComputedStyle(e).position !== 'fixed').slice(0, 3).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)}`)
    return { over: d.scrollWidth - d.clientWidth, wide }
  })
  out.reflow.push({ role, page: name, path, over: over.over, wide: over.wide })
  if (over.over > 0) console.log(`   reflow 320: ${name} overflows by ${over.over}px ${over.wide.join(' ')}`)
}
/** Tab through the page; for each stop record the control and whether it shows a focus indicator. */
async function tabbing(p, name, max = 70) {
  await p.setViewportSize({ width: 1280, height: 900 })
  await settle(p)
  await p.evaluate(() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0) })
  const stops = []
  for (let i = 0; i < max; i++) {
    await p.keyboard.press('Tab')
    const s = await p.evaluate(() => {
      const e = document.activeElement
      if (!e || e === document.body) return null
      const cs = getComputedStyle(e)
      const ring = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none')
      const r = e.getBoundingClientRect()
      const name = (e.getAttribute('aria-label') || e.innerText || e.getAttribute('placeholder') || e.getAttribute('name') || e.id || '').replace(/\s+/g, ' ').trim().slice(0, 40)
      // The ring's colour against the background behind it (WCAG 1.4.11 asks 3:1). Outline first, then the first colour of a box-shadow.
      const parse = (c) => { const m = (c || '').match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a } }
      const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
      const ringColour = parse(cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 ? cs.outlineColor : (cs.boxShadow.match(/rgba?\([^)]+\)/) || [''])[0])
      let a = parseFloat(cs.outlineOffset) < 0 ? e : e.parentElement, bg = null
      while (a && !bg) { const c = parse(getComputedStyle(a).backgroundColor); if (c && c.a > 0.99) bg = c; a = a.parentElement }
      const ringRatio = ringColour && bg ? Math.round(((Math.max(lum(ringColour), lum(bg)) + 0.05) / (Math.min(lum(ringColour), lum(bg)) + 0.05)) * 100) / 100 : null
      return { tag: e.tagName.toLowerCase() + (e.type ? `[${e.type}]` : ''), name, ring: !!ring, ringRatio, visible: r.width > 0 && r.height > 0, y: Math.round(r.top + window.scrollY) }
    })
    if (!s) break
    if (name === 'article editor' && ['Write', 'Preview', 'Bold'].includes(s.name)) {
      const box = await p.locator(':focus').boundingBox()
      if (box) await p.screenshot({ path: `${SHOTS}/focus-${s.name.toLowerCase()}.png`, clip: { x: Math.max(0, box.x - 90), y: Math.max(0, box.y - 30), width: Math.min(360, 1280 - Math.max(0, box.x - 90)), height: box.height + 60 } })
    }
    if (stops.length && stops[0].tag === s.tag && stops[0].name === s.name && stops[0].y === s.y && i > 3) break
    stops.push(s)
  }
  const noRing = stops.filter((s) => !s.ring)
  const hidden = stops.filter((s) => !s.visible)
  const weak = stops.filter((s) => s.ring && s.ringRatio !== null && s.ringRatio < 3)
  out.keyboard.push({ page: name, stops: stops.length, noRing, hidden, weak })
  console.log(`keyboard ${name.padEnd(26)} stops=${stops.length} noRing=${noRing.length}${noRing.length ? ' [' + noRing.slice(0, 4).map((s) => s.tag + ' "' + s.name + '"').join('; ') + ']' : ''} invisibleStops=${hidden.length} ringUnder3to1=${weak.length}${weak.length ? ' [' + weak.slice(0, 5).map((s) => s.tag + ' "' + s.name + '" ' + s.ringRatio).join('; ') + ']' : ''}`)
}

// ---- unsigned pages
const anon = await person('203.0.113.231', 'anon')
for (const [path, name] of [['/portal/sign-in', 'sign-in'], ['/portal/recover', 'recover'], ['/portal/claim/not-a-real-token', 'claim (bad token)']]) await visit(anon, 'visitor', path, name)

// ---- people
const fac = await person('203.0.113.232', 'faculty')
const hed = await person('203.0.113.233', 'head')
const reg = await person('203.0.113.234', 'registrar')
await enrol(fac, 'judge.faculty.physics@example.invalid')
await enrol(hed, 'judge.head.physics@example.invalid')
await enrol(reg, 'judge.registrar@example.invalid')
sql(`update identity.session_assurance set "verifiedAt" = now()`)
const draftId = sql(`select id from identity.article where title = 'Sample: a first draft about spring water'`)
const retId = sql(`select id from identity.article where title = 'Sample: Rainfall and terrace soils in the Swat valley'`)
const facUser = sql(`select id from identity."user" where email = 'judge.faculty.physics@example.invalid'`)

for (const [path, name] of [['/portal', 'home'], ['/portal/profile', 'profile'], ['/portal/publications', 'publications'], ['/portal/courses', 'courses'], ['/portal/cv', 'cv'], ['/portal/articles', 'articles list'], [`/portal/articles/${draftId}`, 'article editor'], [`/portal/articles/${draftId}/history`, 'article history'], ['/portal/delegation', 'delegation'], ['/portal/notifications', 'notifications'], ['/portal/security', 'security']]) await visit(fac, 'faculty', path, name)
for (const [path, name] of [['/portal', 'home (head)'], ['/portal/articles/review', 'article review queue'], [`/portal/articles/review/${retId}`, 'article review'], ['/portal/department', 'my department'], ['/portal/department/review', 'access review'], ['/portal/activate', 'activate'], ['/portal/review', 'publication review']]) await visit(hed, 'head', path, name)
for (const [path, name] of [['/portal', 'home (registrar)'], ['/portal/registrar', 'registrar'], [`/portal/registrar/${facUser}`, 'registrar: a person'], ['/portal/registrar/departments', 'departments'], ['/portal/registrar/departments/physics', 'department: physics'], ['/portal/registrar/invite', 'invite']]) await visit(reg, 'registrar', path, name)

// ---- a valid invitation page (the Registrar makes one; a stranger opens the link)
await reg.setViewportSize({ width: 1280, height: 900 })
await reg.goto(ORIGIN + '/portal/registrar/invite'); await settle(reg)
await reg.getByLabel('Full name').fill('Dr Walk Invitee (Sample)')
await reg.getByLabel('Email address').fill('walk.invitee@example.invalid')
await reg.getByLabel('Public page address').fill('sample-person-02')
await reg.getByLabel('Department').selectOption('Physics')
await reg.getByTestId('invite-submit').click()
await reg.getByTestId('invite-result').waitFor()
const link = (await reg.getByTestId('invite-text').innerText()).match(/https?:\/\/\S+\/portal\/claim\/[A-Za-z0-9_-]+/)?.[0]
await visit(reg, 'registrar', '/portal/registrar/invite', 'invite (after sending)').catch(() => {})
if (link) { const u = new URL(link); await visit(anon, 'visitor', u.pathname, 'claim (valid invitation)') } else out.notCovered.push('claim page with a valid invitation (no link found in the invite text)')
out.notCovered.push('/portal/pending (needs an account waiting for confirmation that can sign in), /portal/review/[id] (needs a publication claim), error and empty states other than those the seed produces')

// ---- keyboard on the main flows
await anon.goto(ORIGIN + '/portal/sign-in'); await tabbing(anon, 'sign-in')
await fac.goto(ORIGIN + `/portal/articles/${draftId}`); await fac.locator('form.portal-article-form[data-ready=true]').waitFor(); await tabbing(fac, 'article editor', 90)
await hed.goto(ORIGIN + `/portal/articles/review/${retId}`); await tabbing(hed, 'article review', 90)
await hed.goto(ORIGIN + '/portal/department/review'); await hed.locator('form[data-testid=review-form][data-ready=true]').waitFor(); await tabbing(hed, 'access review', 60)
await reg.goto(ORIGIN + '/portal/registrar/invite'); await tabbing(reg, 'registrar invite', 60)

out.pageErrors = problems
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(out, null, 2))
// A summary a person can read.
const by = new Map()
for (const r of out.axe) for (const v of r.violations) { const k = v.id; const e = by.get(k) ?? { impact: v.impact, help: v.help, pages: new Set(), first: v.first }; e.pages.add(`${r.page}@${r.width}`); by.set(k, e) }
console.log('\n=== distinct axe findings ===')
for (const [id, e] of by) console.log(`${id} (${e.impact}) on ${e.pages.size} page-views: ${e.help}\n   e.g. ${e.first?.target} :: ${e.first?.html}`)
const fails = new Map(); const undet = new Map()
for (const r of out.axe) { for (const f of r.hand.failing) fails.set(`${f.target} ${f.ratio}/${f.need}`, f); for (const u of r.hand.undetermined) undet.set(u.target + u.why, u) }
console.log(`\ncontrast worked out by hand: ${out.axe.reduce((n, r) => n + r.hand.checked, 0)} node-checks; failing (distinct): ${fails.size}; undetermined (distinct): ${undet.size}`)
for (const f of fails.values()) console.log('  FAIL', JSON.stringify(f))
for (const u of undet.values()) console.log('  ?', JSON.stringify(u))
console.log(`\npages checked: ${new Set(out.axe.map((r) => r.page)).size}; page-views ${out.axe.length}; with a violation ${out.axe.filter((r) => r.violations.length).length}; reflow overflows ${out.reflow.filter((r) => r.over > 0).length}`)
await browser.close()
