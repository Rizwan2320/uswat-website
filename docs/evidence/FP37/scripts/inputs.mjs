/**
 * FP-37 slice 2: hostile inputs and files, and the signed message to the public site. Production build, scratch database, Sample data only.
 * Callers: FP (faculty of Physics, owner of the records) and HP (head of Physics, who reviews them). Actions are POSTed directly with the
 * caller's own cookies (ids from the build manifest, as in authz-actions.mjs); Chromium is used to see what the pages show.
 * Env: ORIGIN, PASSWORD, PDB, CMSDB, MANIFEST, OUT, BRIDGE_SECRET.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { createHash, createHmac } from 'node:crypto'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, CMSDB, MANIFEST, OUT, BRIDGE_SECRET } = process.env
const sql = (q, db = PDB) => execFileSync('psql', [db, '-tAc', q]).toString().trim()
const browser = await chromium.launch()
const R = [] // results
const log = (id, label, pass, detail = '') => { R.push({ id, label, pass, detail }); console.log(`${pass === null ? 'NOTRUN' : pass ? 'PASS' : 'FAIL'} ${id} ${label}${detail ? '  :: ' + String(detail).slice(0, 170) : ''}`) }

const node = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).node
const ACT = {}
for (const [id, v] of Object.entries(node)) {
  if (!String(v.filename).includes('/modules/portal/')) continue
  const pages = Object.keys(v.workers).filter((k) => k.startsWith('app/(portal)/'))
  const pick = pages.find((k) => !k.includes('[')) ?? pages[0]
  ACT[v.exportedName] = { id, path: pick ? '/' + pick.replace(/^app\/\([a-z]+\)\//, '').replace(/\/page$/, '').replace(/\[[^\]]+\]/g, 'x') : '/portal' }
}
const WHO = { FP: 'judge.faculty.physics', HP: 'judge.head.physics' }
const who = {}
let n = 210
for (const [k, w] of Object.entries(WHO)) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': `203.0.113.${n++}` }, viewport: { width: 1280, height: 1000 } })
  const p = await ctx.newPage(); p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  const cdp = await ctx.newCDPSession(p); await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  await p.goto(ORIGIN + '/portal/sign-in'); await p.getByLabel('Email address').fill(`${w}@example.invalid`); await p.getByLabel('Password').fill(PASSWORD)
  await p.getByRole('button', { name: 'Sign in with password' }).click(); await p.waitForURL('**/portal/enrol', { timeout: 30000 })
  await p.getByRole('button', { name: 'Add a passkey' }).click(); await p.getByRole('list', { name: 'Save your recovery codes' }).waitFor({ timeout: 60000 })
  await p.getByLabel('I have saved these codes').check(); await p.getByRole('button', { name: 'Continue to the portal' }).click(); await p.waitForURL('**/portal', { timeout: 30000 })
  who[k] = { ctx, p }
}
const uid = Object.fromEntries(Object.entries(WHO).map(([k, w]) => [k, sql(`select id from identity."user" where email='${w}@example.invalid'`)]))

async function call(caller, name, args) {
  const a = ACT[name]; const t0 = performance.now()
  const r = await who[caller].ctx.request.post(ORIGIN + a.path, { headers: { 'Next-Action': a.id, 'Content-Type': 'text/plain;charset=UTF-8', Accept: 'text/x-component', Origin: ORIGIN }, data: JSON.stringify(args), failOnStatusCode: false, maxRedirects: 0, timeout: 60000 }).catch((e) => ({ status: () => 0, text: async () => 'REQUEST ERROR ' + String(e).slice(0, 100) }))
  const raw = await r.text(); const ms = Math.round(performance.now() - t0)
  const line = raw.split('\n').find((l) => /^1:/.test(l)); let value = null
  if (line) { try { value = JSON.parse(line.slice(2)) } catch { value = line.slice(2, 200) } }
  return { http: r.status(), raw, value, ms }
}
const ok = (r) => r.value && typeof r.value === 'object' && r.value.ok === true
const count = (t, where = '') => Number(sql(`select count(*) from identity.${t} ${where}`))
const W = (o = {}) => ({ workType: 'article', title: 'Sample paper', authors: 'A. Author', year: '2024', venue: 'Journal of Sample Results', doi: '', url: '', ...o })

// ================= A. CSV: text a spreadsheet could read as a formula
const BAD = ['=1+1', '+1+1', '-1+1', '@SUM(A1)', '\t=1+1', '\r=1+1', '=HYPERLINK("http://evil.invalid","x")', ' =1+1', '＝1+1', "=cmd|' /C calc'!A0", '-2+3', '@x']
let i = 0
for (const b of BAD) { i++; await call('FP', 'addWork', [W({ title: `${b}`, authors: `${b}\n${b}`, venue: `${b}`.slice(0, 190) || 'v' }), 'manual']) }
const csvIn = 'type,title,authors,year,venue,doi,url\r\narticle,"=1+1 imported","+cmd|x; @y",2022,"-5+5",,\r\narticle,"@import round trip","=A1",2021,"=B2",,\r\n'
const imp = await call('FP', 'importWorks', [csvIn, 'sheet.csv'])
const csvRoundTrip = ok(imp)
const ex = await call('FP', 'exportWorks', ['csv'])
const text = ex.value?.text ?? ex.value?.data?.text ?? ''
function parseCsv(s) { const rows = []; let row = [], cur = '', q = false; for (let k = 0; k < s.length; k++) { const c = s[k]; if (q) { if (c === '"' && s[k + 1] === '"') { cur += '"'; k++ } else if (c === '"') q = false; else cur += c } else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = '' } else if (c === '\r') { /* skip */ } else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = '' } else cur += c } if (cur || row.length) { row.push(cur); rows.push(row) } return rows }
const rows = parseCsv(text.replace(/^﻿/, ''))
const cells = rows.slice(1).flat()
const risky = cells.filter((c) => /^[=+\-@\t\r]/.test(c))
log('A1', 'CSV export has rows from the hostile works and the imported file', rows.length > 5, `${rows.length - 1} rows`)
log('A2', 'No exported CSV cell starts with = + - @ tab or return (incl. after a CSV import)', risky.length === 0 && rows.length > 5, risky.length ? JSON.stringify(risky.slice(0, 4)) : `${cells.length} cells checked, import accepted: ${csvRoundTrip}`)
const bib = (await call('FP', 'exportWorks', ['bibtex'])).value?.text ?? ''
const ris = (await call('FP', 'exportWorks', ['ris'])).value?.text ?? ''
const inj = await call('FP', 'addWork', [W({ title: 'x} @misc{evil, title={y', authors: 'ER  - \nTY  - BOOK', venue: 'v' }), 'manual'])
const bib2 = (await call('FP', 'exportWorks', ['bibtex'])).value?.text ?? ''
const ris2 = (await call('FP', 'exportWorks', ['ris'])).value?.text ?? ''
log('A3', 'BibTeX: a title cannot close its entry and start another', !/@misc\{evil/.test(bib2) , `accepted: ${ok(inj)}`)
log('A4', 'RIS: an author cannot end the record early', ris2.split('\n').filter((l) => /^ER {2}-/.test(l)).length === ris2.split('\n').filter((l) => /^TY {2}-/.test(l)).length, '')

// ================= B. links: only http(s), no credentials
const URLS = ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', ' javascript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:x', '//evil.invalid/x', 'http://user:pw@evil.invalid/', 'ftp://x.invalid/f', 'https://ok.invalid/p?q=1']
for (const u of URLS) {
  const before = count('publication_candidate', `where "userId"='${uid.FP}'`)
  const r = await call('FP', 'addWork', [W({ title: `link test ${URLS.indexOf(u)}`, url: u }), 'manual'])
  const row = sql(`select url from identity.publication_candidate where "userId"='${uid.FP}' and title='link test ${URLS.indexOf(u)}'`)
  const good = u.startsWith('https://ok.')
  log('B1', `work link ${JSON.stringify(u).slice(0, 44)} -> ${good ? 'kept' : 'refused or empty'}`, good ? row === u : !/^(javascript|data|vbscript|ftp|\/\/|http:\/\/user)/i.test(row.trim()) && !/script/i.test(row), `ok:${ok(r)} stored:${JSON.stringify(row)}`)
  void before
}
const EDIT = { bio: { en: 'bio', ur: '' }, researchInterests: ['soil'], officeLocation: 'room', officeHours: '', orcid: '', scholarUrl: '', cvLink: '', visibility: { email: 'hidden', photo: 'hidden' } }
for (const [field, u] of [['cvLink', 'javascript:alert(1)'], ['cvLink', 'data:text/html,x'], ['cvLink', '//evil.invalid'], ['scholarUrl', 'javascript:alert(1)'], ['scholarUrl', 'https://evil.invalid/x'], ['scholarUrl', 'http://user:pw@scholar.google.com/x']]) {
  const r = await call('FP', 'saveProfile', [{ ...EDIT, [field]: u }])
  const stored = sql(`select count(*) from identity.profile_draft x where x."userId"='${uid.FP}' and (x::text ilike '%javascript:%' or x::text ilike '%data:text%' or x::text ilike '%evil.invalid%')`)
  log('B2', `profile ${field} ${u.slice(0, 40)} refused`, !ok(r) && stored === '0', `answer ${JSON.stringify(r.value)?.slice(0, 90)} stored-hits ${stored}`)
}

// ================= C. markup in every text field: what the pages show
const MARK = '<script>alert(1)</script><img src=x onerror=alert(1)><iframe src="http://evil.invalid"></iframe><a href="javascript:alert(1)">x</a>'
await call('FP', 'saveProfile', [{ ...EDIT, bio: { en: MARK, ur: MARK }, researchInterests: [MARK.slice(0, 55)], officeLocation: MARK.slice(0, 110), officeHours: MARK.slice(0, 190) }])
await call('FP', 'submitProfile', [])
await call('FP', 'addCourse', [{ code: 'PHY 9', title: MARK.slice(0, 100), season: 'Fall', year: 2026, programme: MARK.slice(0, 60) }])
await call('FP', 'addWork', [W({ title: MARK.slice(0, 400), venue: MARK.slice(0, 190), authors: MARK.slice(0, 90) }), 'manual'])
const artDraft = sql(`select id from identity.article where title like 'Sample: a first draft%'`)
const rev = Number(sql(`select rev from identity.article where id='${artDraft}'`))
const sv = await call('FP', 'saveArticle', [{ id: artDraft, rev, title: MARK.slice(0, 150), summary: MARK.slice(0, 250), body: `${MARK}\n\n[click](javascript:alert(1))\n\n![x](javascript:alert(1))\n\n<p onclick="alert(1)">para</p>`, language: 'en', topic: null, keywords: [MARK.slice(0, 40)] }])
log('C0', 'article saved with markup (so the pages have something to show)', ok(sv), JSON.stringify(sv.value)?.slice(0, 120))
const artReview = sql(`select id from identity.article where title like 'Sample: Rainfall%'`)
async function domCheck(caller, path) {
  const p = who[caller].p; let dialogs = 0; const h = () => { dialogs++ }; p.on('dialog', async (d) => { dialogs++; await d.dismiss().catch(() => {}) })
  await p.goto(ORIGIN + path, { waitUntil: 'load' }); await new Promise((x) => setTimeout(x, 800))
  const bad = await p.evaluate(() => {
    const q = (s) => document.querySelectorAll(s).length
    return { scriptsWithAlert: [...document.querySelectorAll('script')].filter((s) => !/__next_f|self\.__next/.test(s.textContent || '') && /alert\(1\)/.test(s.textContent || '')).length, iframes: q('main iframe'), onerror: q('main [onerror]'), onclick: q('main [onclick]'), jsLinks: [...document.querySelectorAll('a[href]')].filter((a) => /^\s*javascript:/i.test(a.getAttribute('href'))).length, imgBad: q('main img[src="x"]'), shown: /<script>alert/.test(document.querySelector('main')?.textContent || '') }
  })
  p.removeListener('dialog', h)
  return { dialogs, ...bad, status: p.url().replace(ORIGIN, '') }
}
for (const [c, path] of [['FP', '/portal/profile'], ['FP', '/portal/publications'], ['FP', '/portal/courses'], ['FP', '/portal/articles'], ['FP', `/portal/articles/${artDraft}`], ['FP', `/portal/articles/${artDraft}/history`], ['HP', `/portal/review/${uid.FP}`], ['HP', '/portal/review'], ['HP', '/portal/articles/review']]) {
  const d = await domCheck(c, path)
  const clean = d.dialogs === 0 && d.scriptsWithAlert === 0 && d.iframes === 0 && d.onerror === 0 && d.onclick === 0 && d.jsLinks === 0 && d.imgBad === 0
  log('C1', `${c} ${path.replace(/[0-9a-f-]{36}|[A-Za-z0-9]{32}/g, ':id')} shows markup as text only`, clean, JSON.stringify(d))
}

// ================= D. over-long text is refused by the server
const big = (k) => 'x'.repeat(k)
const D = [
  ['addWork title 501', 'addWork', [W({ title: big(501) }), 'manual'], [W({ title: big(500) + '', authors: 'D. Control' }), 'manual']],
  ['addWork venue 201', 'addWork', [W({ title: 'limit venue', venue: big(201) }), 'manual'], [W({ title: 'limit venue ok', venue: big(200) }), 'manual']],
  ['addWork 101 authors', 'addWork', [W({ title: 'limit authors', authors: Array.from({ length: 101 }, (_, k) => `Author ${k}`).join('\n') }), 'manual'], [W({ title: 'limit authors ok', authors: Array.from({ length: 100 }, (_, k) => `Author ${k}`).join('\n') }), 'manual']],
  ['addWork title 200 KB', 'addWork', [W({ title: big(200_000) }), 'manual'], null],
  ['addWork doi 5 KB', 'addWork', [W({ title: 'doi long', doi: '10.1234/' + big(5000) }), 'manual'], null],
  ['saveProfile bio 1 MB', 'saveProfile', [{ ...EDIT, bio: { en: big(1_000_000), ur: '' } }], [EDIT]],
  ['saveProfile interests 500', 'saveProfile', [{ ...EDIT, researchInterests: Array.from({ length: 500 }, (_, k) => `t${k}`) }], null],
  ['addCourse title 10 KB', 'addCourse', [{ code: 'PHY 1', title: big(10_000), season: 'Fall', year: 2026, programme: '' }], null],
  ['saveArticle body 3 MB', 'saveArticle', [{ id: artDraft, rev: Number(sql(`select rev from identity.article where id='${artDraft}'`)), title: 'big', summary: '', body: big(3_000_000), language: 'en', topic: null, keywords: [] }], null],
  ['saveArticle keywords 1000', 'saveArticle', [{ id: artDraft, rev: Number(sql(`select rev from identity.article where id='${artDraft}'`)), title: 'kw', summary: '', body: 'b', language: 'en', topic: null, keywords: Array.from({ length: 1000 }, (_, k) => `k${k}`) }], null],
  ['grantDelegation days 99999', 'grantDelegation', [{ delegateEmail: 'judge.head.botany@example.invalid', sections: ['profile'], days: 99999 }], null],
  ['saveCadence nonsense', 'saveCadence', [{ cadence: 'every-second' }], null],
]
for (const [label, name, args, control] of D) {
  const r = await call('FP', name, args)
  const refused = !ok(r)
  const stored = name === 'addWork' && /limit|doi long|^x+$/.test(label) ? sql(`select count(*) from identity.publication_candidate where "userId"='${uid.FP}' and (length(title) > 500 or length(venue) > 200 or jsonb_array_length(authors) > 100)`) : '0'
  let ctl = ''
  if (control) { const c = await call('FP', name, control); ctl = ` control ${ok(c) ? 'accepted' : 'REFUSED ' + JSON.stringify(c.value)?.slice(0, 60)}` }
  log('D1', `${label} refused`, refused && stored === '0', `http ${r.http} ${r.ms} ms ${JSON.stringify(r.value)?.slice(0, 70) ?? ''}${ctl}`)
}

// ================= E. hostile import files
const entry = (k) => `@article{k${k},\n  title = {Imported sample paper number ${k}},\n  author = {Author, Sample and Other, Test},\n  journal = {Journal of Sample Results},\n  year = {2020}\n}\n`
const csvRows = (n) => 'type,title,authors,year,venue\r\n' + Array.from({ length: n }, (_, k) => `article,"Csv sample paper ${k}","A. Author",2020,"Journal"`).join('\r\n') + '\r\n'
const E = [
  ['control: 3 BibTeX records', Array.from({ length: 3 }, (_, k) => entry(9000 + k)).join(''), 'ctl.bib', true],
  ['BibTeX over 200 KB', Array.from({ length: 1500 }, (_, k) => entry(k)).join(''), 'big.bib', false],
  ['CSV with 501 records', csvRows(501), 'many.csv', 'capped'],
  ['binary data as .bib', '\u0000\u0001\u0002PNG\r\n\u001a\n' + '\u0000'.repeat(5000), 'a.bib', false],
  ['one 150 KB line', '@article{a,\n title = {' + big(150_000) + '},\n year = {2020}\n}', 'line.bib', 'nothing'],
  ['50,000 nested braces', '@article{a,\n title = {' + '{'.repeat(50_000) + '}'.repeat(50_000) + '},\n year = {2020}\n}', 'nest.bib', 'nothing'],
  ['20,000 RIS lines', 'TY  - JOUR\r\n' + 'TI  - x\r\n'.repeat(20_000) + 'PY  - 2020\r\nER  - \r\n', 'lines.ris', 'nothing'],
  ['10,000-column CSV header', Array.from({ length: 10_000 }, (_, k) => `c${k}`).join(',') + '\r\n' + 'a,b\r\n', 'wide.csv', false],
  ['wrong file type name', entry(1), 'run.exe', 'any'],
  ['path in the file name', entry(2), '../../etc/passwd.bib', 'any'],
]
for (const [label, text, filename, expectOk] of E) {
  const before = count('publication_candidate', `where "userId"='${uid.FP}'`)
  const r = await call('FP', 'importWorks', [text, filename])
  const added = count('publication_candidate', `where "userId"='${uid.FP}'`) - before
  const fast = r.ms < 3000
  const good = expectOk === true ? ok(r) && added > 0 : expectOk === false ? !ok(r) && added === 0 : expectOk === 'nothing' ? added === 0 : expectOk === 'capped' ? (!ok(r) && added === 0) || added <= 500 : true
  log('E1', `${label}`, good && fast, `http ${r.http} ${r.ms} ms ok:${ok(r)} added:${added} ${JSON.stringify(r.value)?.slice(0, 60) ?? ''}`)
}

// ================= F. the signed message to the public site
const secret = BRIDGE_SECRET
const sign = (body, now = Date.now()) => { const t = String(now); const h = createHash('sha256').update(body).digest('hex'); return { 'x-uswat-timestamp': t, 'x-uswat-signature': createHmac('sha256', secret).update(`${t}.${h}`).digest('hex') } }
const post = async (path, body, headers) => { const t0 = performance.now(); const r = await fetch(ORIGIN + path, { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } }).catch((e) => ({ status: 0, text: async () => String(e) })); const text = await r.text(); return { status: r.status, len: text.length, text, ms: Math.round(performance.now() - t0) } }
let slug = ''
try { slug = CMSDB ? sql(`select slug from people where slug is not null limit 1`, CMSDB) : '' } catch { slug = '' }
const msg = (o = {}) => ({ subject: slug || 'sample-author-physics', approvedAt: new Date().toISOString(), edit: null, publications: [], ...o })
const b0 = JSON.stringify({ subject: slug || 'nobody', lookup: true })
const person = await post('/api/portal/person', JSON.stringify({ subject: slug || 'nobody' }), sign(JSON.stringify({ subject: slug || 'nobody' })))
log('F0', 'control: a correctly signed lookup of an existing People page is answered', slug ? person.status === 200 && /found/.test(person.text) : null, slug ? `slug ${slug} -> ${person.status} ${person.text.slice(0, 60)}` : 'no People record in the scratch CMS')
void b0
const good = JSON.stringify(msg())
const cases = [
  ['no headers', good, {}],
  ['wrong signature', good, { ...sign(good), 'x-uswat-signature': '0'.repeat(64) }],
  ['signature of another body', good, sign(good + ' ')],
  ['10 minutes old', good, sign(good, Date.now() - 600_000)],
  ['10 minutes in the future', good, sign(good, Date.now() + 600_000)],
  ['not JSON', 'not json', sign('not json')],
  ['JSON array', '[]', sign('[]')],
  ['missing subject', JSON.stringify({ approvedAt: 'x', edit: null, publications: [] }), null],
  ['subject with a path in it', JSON.stringify(msg({ subject: '../../etc/passwd' })), null],
  ['publications is a string', JSON.stringify(msg({ publications: 'x' })), null],
  ['work title is a number', JSON.stringify(msg({ publications: [{ title: 5, url: '', year: 2020, venue: '', workType: 'article', featured: false }] })), null],
  ['work type not on the list', JSON.stringify(msg({ publications: [{ title: 't', url: '', year: 2020, venue: '', workType: 'rootkit', featured: false }] })), null],
  ['201 works', JSON.stringify(msg({ publications: Array.from({ length: 201 }, (_, k) => ({ title: `t${k}`, url: '', year: 2020, venue: '', workType: 'article', featured: false })) })), null],
  ['title 100 KB', JSON.stringify(msg({ publications: [{ title: big(100_000), url: '', year: 2020, venue: '', workType: 'article', featured: false }] })), null],
  ['body 500 KB (over the limit)', JSON.stringify(msg({ edit: { bio: { en: big(500_000), ur: '' }, cvLink: '', visibility: { email: 'hidden', photo: 'hidden' } } })), null],
  ['work link javascript:', JSON.stringify(msg({ publications: [{ title: 'unsafe link', url: 'javascript:alert(1)', year: 2020, venue: '', workType: 'article', featured: false }] })), null],
  ['CV link javascript:', JSON.stringify(msg({ edit: { bio: { en: 'b', ur: '' }, cvLink: 'javascript:alert(1)', visibility: { email: 'hidden', photo: 'hidden' } } })), null],
  ['unknown extra field', JSON.stringify({ ...msg(), role: 'admin', __proto__: { x: 1 } }), null],
  ['a person who does not exist', JSON.stringify(msg({ subject: 'no-such-person-anywhere' })), null],
]
for (const [label, body, headers] of cases) {
  const r = await post('/api/portal/publish', body, headers ?? sign(body))
  const empty404 = r.status === 404 && r.len === 0
  const unsafe = /unsafe|link javascript|CV link/.test(label)
  const wrote = unsafe && r.status === 200
  const extra = label === 'unknown extra field'
  log('F1', extra ? `${label} -> ignored, nothing written` : `${label} -> same empty 404`, extra ? r.status === 200 && /"changed":false/.test(r.text) : empty404 && !wrote, `status ${r.status} body ${r.len} bytes ${r.ms} ms`)
}
const goodBody = JSON.stringify(msg())
const accepted = await post('/api/portal/publish', goodBody, sign(goodBody))
log('F2', 'control: a correctly signed message for an existing People page is accepted', slug ? accepted.status === 200 : null, slug ? `status ${accepted.status} ${accepted.text.slice(0, 60)}` : 'no People record')
const replay = await post('/api/portal/publish', goodBody, sign(goodBody))
log('F3', 'the same message sent again within five minutes (recorded: replay is allowed, the message is idempotent)', null, `status ${replay.status} ${replay.text.slice(0, 60)}`)

fs.writeFileSync(OUT, JSON.stringify(R, null, 2))
const f = R.filter((x) => x.pass === false), nr = R.filter((x) => x.pass === null)
console.log(`\nchecks ${R.length}: pass ${R.filter((x) => x.pass).length}, FAIL ${f.length}, recorded or not run ${nr.length}`)
await browser.close()
