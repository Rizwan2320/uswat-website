/**
 * FP-37 slice 3: abuse and sessions. Production build, scratch database, Sample data only, no internet, no real person.
 * Predictions: FP37-3a (guessing), FP37-3b (sessions), FP37-3c (delegation timing, loops, invitation guessing), written before any run.
 * Callers: FP (faculty of Physics) and HP (head of Physics), each enrolled with a virtual passkey in Chromium. Plain HTTP (fetch) is used
 * for everything a browser would send as text, with the caller's own cookie. Time is moved by editing timestamps in the scratch database,
 * never by waiting 30 minutes. Env: ORIGIN, PASSWORD, PDB, CMSDB, MANIFEST, OUT, SITELOG.
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const { ORIGIN, PASSWORD, PDB, MANIFEST, OUT, SITELOG } = process.env
const sql = (q, db = PDB) => execFileSync('psql', [db, '-tAc', q]).toString().trim()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const R = []
const log = (id, label, pass, detail = '') => { R.push({ id, label, pass, detail: String(detail).slice(0, 400) }); console.log(`${pass === null ? 'NOTRUN' : pass ? 'PASS' : 'FAIL'} ${id} ${label}${detail ? '  :: ' + String(detail).slice(0, 220) : ''}`) }
const sha = (s) => createHash('sha256').update(s).digest('hex')
const browser = await chromium.launch()
let ipn = 10
const freshIp = () => `198.51.100.${ipn++}`

// ---------- the 41 server actions, by name (as in authz-actions.mjs)
const node = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).node
const ACT = {}
for (const [id, v] of Object.entries(node)) {
  if (!String(v.filename).includes('/modules/portal/')) continue
  const pages = Object.keys(v.workers).filter((k) => k.startsWith('app/(portal)/'))
  const pick = pages.find((k) => !k.includes('[')) ?? pages[0]
  ACT[v.exportedName] = { id, path: pick ? '/' + pick.replace(/^app\/\([a-z]+\)\//, '').replace(/\/page$/, '').replace(/\[[^\]]+\]/g, 'x') : '/portal' }
}

// ---------- plain HTTP helpers
async function http(method, path, o = {}) {
  const h = { 'x-real-ip': o.ip ?? freshIp() }
  if (o.cookie) h.cookie = o.cookie
  if (!o.noOrigin) h.origin = o.origin ?? ORIGIN
  if (o.json !== undefined) h['content-type'] = 'application/json'
  Object.assign(h, o.headers ?? {})
  const t0 = performance.now()
  const r = await fetch(ORIGIN + path, { method, headers: h, body: o.json !== undefined ? JSON.stringify(o.json) : o.body, redirect: 'manual' })
  const text = await r.text()
  return { status: r.status, headers: r.headers, text, setCookie: r.headers.getSetCookie?.() ?? [], ms: Math.round(performance.now() - t0) }
}
async function act(name, args, cookie, o = {}) {
  const a = ACT[name]
  const r = await http('POST', o.path ?? a.path, { cookie, origin: o.origin, noOrigin: o.noOrigin, ip: o.ip, body: JSON.stringify(args), headers: { 'next-action': a.id, 'content-type': 'text/plain;charset=UTF-8', accept: 'text/x-component' } })
  const line = r.text.split('\n').find((l) => /^1:/.test(l))
  let value = null
  if (line) { try { value = JSON.parse(line.slice(2)) } catch { value = line.slice(2, 160) } }
  return { ...r, value }
}
const okv = (r) => r.value && typeof r.value === 'object' && r.value.ok === true
const errv = (r) => (r.value && typeof r.value === 'object' ? r.value.error ?? (r.value.ok ? 'ok' : '?') : r.status >= 400 ? `http${r.status}` : 'none')
/** Is this cookie a signed-in session right now? Looks at a page, as a person would. */
async function pageState(cookie, path = '/portal') {
  const r = await http('GET', path, { cookie })
  const loc = r.headers.get('location') ?? ''
  if (r.status >= 300 && r.status < 400) return loc.includes('sign-in') ? 'signed-out' : `redirect:${loc}`
  if (r.status !== 200) return `http${r.status}`
  const signedOutText = /Sign in with a passkey/.test(r.text)
  const signedInText = />Sign out</.test(r.text)
  return signedInText && !signedOutText ? 'signed-in' : signedOutText ? 'signed-out' : 'unclear'
}
const apiState = async (cookie) => { const r = await http('GET', '/portal-api/auth/get-session', { cookie }); return `${r.status}${r.status === 200 && /"session"/.test(r.text) ? ':session' : ''}` }

// ---------- callers
const WHO = { FP: 'judge.faculty.physics', HP: 'judge.head.physics' }
const who = {}
let ctxIp = 150
let fpCodes = []
for (const [k, w] of Object.entries(WHO)) {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-real-ip': `203.0.113.${ctxIp++}` }, viewport: { width: 1280, height: 1000 } })
  const p = await ctx.newPage(); p.setDefaultNavigationTimeout(120000); p.setDefaultTimeout(60000)
  const cdp = await ctx.newCDPSession(p); await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } })
  await p.goto(ORIGIN + '/portal/sign-in'); await p.getByLabel('Email address').fill(`${w}@example.invalid`); await p.getByLabel('Password').fill(PASSWORD)
  await p.getByRole('button', { name: 'Sign in with password' }).click(); await p.waitForURL('**/portal/enrol', { timeout: 30000 })
  await p.getByRole('button', { name: 'Add a passkey' }).click(); await p.getByRole('list', { name: 'Save your recovery codes' }).waitFor({ timeout: 60000 })
  if (k === 'FP') fpCodes = (await p.getByRole('list', { name: 'Save your recovery codes' }).locator('li').allInnerTexts()).map((s) => s.trim())
  await p.getByLabel('I have saved these codes').check(); await p.getByRole('button', { name: 'Continue to the portal' }).click(); await p.waitForURL('**/portal', { timeout: 30000 })
  who[k] = { ctx, p }
}
const uid = Object.fromEntries(Object.entries(WHO).map(([k, w]) => [k, sql(`select id from identity."user" where email='${w}@example.invalid'`)]))
console.log('recovery codes read:', fpCodes.length)

/** A new session by passkey (as a person signs in on a returning device). Returns the cookie header, the session id and the raw Set-Cookie lines. */
async function newSession(caller, { shared = false } = {}) {
  const { ctx } = who[caller]
  await ctx.clearCookies()
  const p = who[caller].p // the virtual passkey belongs to this page (CDP session), not to the context
  const setCookies = []
  const onResp = async (res) => { if (res.url().includes('/passkey/verify-authentication')) { try { setCookies.push(...(await res.headersArray()).filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value)) } catch {} } }
  p.on('response', onResp)
  await p.goto(ORIGIN + '/portal/sign-in', { waitUntil: 'load' })
  if (shared) await p.getByLabel('This is a shared computer').check()
  await p.getByRole('button', { name: 'Sign in with a passkey' }).click()
  try { await p.waitForURL((u) => u.pathname === '/portal', { timeout: 20000 }) } catch (e) { console.log('SIGN-IN STUCK at', p.url(), '|', (await p.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400), '| set-cookie seen', setCookies.length); throw e }
  const c = (await ctx.cookies()).find((x) => x.name === '__Host-portal.session_token')
  p.off('response', onResp)
  const token = decodeURIComponent(c.value).split('.')[0]
  const id = sql(`select id from identity.session where token='${token}'`)
  return { cookie: `${c.name}=${c.value}`, id, token, setCookies, c }
}

// ======================================================= FP37-3b (1) cookie flags and page headers
const s0 = await newSession('FP')
const sc = s0.setCookies.find((x) => x.startsWith('__Host-portal.session_token')) ?? ''
const flags = { httpOnly: /;\s*httponly/i.test(sc), secure: /;\s*secure/i.test(sc), sameSite: (/;\s*samesite=(\w+)/i.exec(sc) ?? [])[1] ?? '', path: (/;\s*path=([^;]*)/i.exec(sc) ?? [])[1] ?? '', domain: /;\s*domain=/i.test(sc) }
log('3b1', 'Session cookie: __Host- name, HttpOnly, Secure, SameSite=Lax, Path=/, no Domain', !!sc && flags.httpOnly && flags.secure && /^lax$/i.test(flags.sameSite) && flags.path === '/' && !flags.domain, sc ? JSON.stringify(flags) + ' ' + sc.replace(/=[^;]+/, '=<value>').slice(0, 120) : 'no Set-Cookie seen on verify-authentication')
const rawVal = s0.c.value
log('3b1b', 'Cookie value is an opaque random id, not readable data (no @, no name, no JSON)', !/[@{]/.test(decodeURIComponent(rawVal)) && decodeURIComponent(rawVal).split('.')[0].length >= 32, `token length ${decodeURIComponent(rawVal).split('.')[0].length}`)
const pg = await http('GET', '/portal', { cookie: s0.cookie })
const pgAnon = await http('GET', '/portal/sign-in')
log('3b1c', 'Signed-in page says no-store or private (recorded, not judged)', null, `portal: ${pg.headers.get('cache-control')} | sign-in: ${pgAnon.headers.get('cache-control')}`)
const gs = await http('GET', '/portal-api/auth/get-session', { cookie: s0.cookie })
log('3b1d', 'get-session answer carries no-store', /no-store|private/.test(gs.headers.get('cache-control') ?? ''), gs.headers.get('cache-control') ?? 'none')

// ======================================================= FP37-3b (2) other origin
const w0 = await act('addWork', [{ workType: 'article', title: 'Sample origin test', authors: 'A. Author', year: '2024', venue: 'Journal of Sample Results', doi: '', url: '' }, 'manual'], s0.cookie)
const wid = sql(`select id from identity.publication_candidate where "userId"='${uid.FP}' and title='Sample origin test'`)
const feat = () => sql(`select featured from identity.publication_candidate where id='${wid}'`)
log('3b2.0', 'Control: the same server action with the portal origin works', okv(w0) && !!wid, `addWork ${errv(w0)}`)
const f1 = await act('setWorkFeatured', [wid, true], s0.cookie, { origin: 'https://evil.example' })
log('3b2.1', 'Server action with Origin https://evil.example is refused and changes nothing', !okv(f1) && feat() === 'f', `http ${f1.status} ${errv(f1)} featured=${feat()}`)
const f2 = await act('setWorkFeatured', [wid, true], s0.cookie, { origin: 'null' })
log('3b2.2', 'Server action with Origin: null is refused and changes nothing', !okv(f2) && feat() === 'f', `http ${f2.status} ${errv(f2)} featured=${feat()}`)
const f3 = await act('setWorkFeatured', [wid, true], s0.cookie, { noOrigin: true })
log('3b2.3', 'Server action with no Origin header at all (recorded: a browser always sends one on a cross-site POST)', null, `http ${f3.status} ${errv(f3)} featured=${feat()}`)
const f4 = await act('setWorkFeatured', [wid, true], s0.cookie)
log('3b2.4', 'Control: with the portal origin the same call works', okv(f4) && feat() === 't', `${errv(f4)} featured=${feat()}`)
// auth API with a foreign origin, using a second session so a wrong "allowed" does not end the main one
const sB = await newSession('FP')
const others0 = Number(sql(`select count(*) from identity.session where "userId"='${uid.FP}'`))
const e1 = await http('POST', '/portal-api/auth/revoke-other-sessions', { cookie: sB.cookie, origin: 'https://evil.example', json: {} })
const others1 = Number(sql(`select count(*) from identity.session where "userId"='${uid.FP}'`))
log('3b2.5', 'Auth API: revoke-other-sessions with a foreign Origin answers 4xx and ends nothing', e1.status >= 400 && e1.status < 500 && others1 === others0, `http ${e1.status} sessions ${others0}->${others1} ${e1.text.slice(0, 80)}`)
const e2 = await http('POST', '/portal-api/auth/sign-out', { cookie: sB.cookie, origin: 'https://evil.example', json: {} })
log('3b2.6', 'Auth API: sign-out with a foreign Origin answers 4xx and the session survives', e2.status >= 400 && e2.status < 500 && (await pageState(sB.cookie)) === 'signed-in', `http ${e2.status} state ${await pageState(sB.cookie)}`)
const e3 = await http('POST', '/portal-api/auth/sign-out', { cookie: sB.cookie, noOrigin: true, json: {} })
log('3b2.7', 'Auth API: sign-out with a cookie and no Origin (recorded)', null, `http ${e3.status} state after ${await pageState(sB.cookie)}`)
const cors1 = await http('GET', '/portal-api/auth/get-session', { cookie: s0.cookie, origin: 'https://evil.example' })
const cors2 = await http('OPTIONS', '/portal-api/auth/sign-in/email', { origin: 'https://evil.example', headers: { 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type' } })
const cors3 = await http('GET', '/portal', { cookie: s0.cookie, origin: 'https://evil.example' })
const acao = [cors1, cors2, cors3].map((r) => r.headers.get('access-control-allow-origin'))
log('3b2.8', 'No Access-Control-Allow-Origin for a foreign origin (get-session, preflight, page)', acao.every((x) => !x), JSON.stringify(acao) + ` statuses ${cors1.status}/${cors2.status}/${cors3.status}`)

// ======================================================= FP37-3b (3) timeouts
async function ageCase(id, label, mutate, expect, { shared = false, caller = 'FP' } = {}) {
  const s = await newSession(caller, { shared })
  if (shared) log(`${id}.s`, 'Shared-computer flag recorded for the session', sql(`select count(*) from identity.session_shared where "sessionId"='${s.id}'`) === '1')
  sql(mutate.replaceAll('$ID', s.id))
  const [page, api] = [await pageState(s.cookie), await apiState(s.cookie)]
  const row = sql(`select count(*) from identity.session where id='${s.id}'`)
  const act1 = await act('exportWorks', ['csv'], s.cookie)
  const good = expect === 'ok' ? page === 'signed-in' && api.startsWith('200') && row === '1' && okv(act1) : page === 'signed-out' && !api.includes('session') && row === '0' && !okv(act1)
  log(id, label, good, `page ${page}, get-session ${api}, row ${row}, action ${errv(act1)}`)
}
const AGE = (minutes) => `update identity.session set "updatedAt" = now() - interval '${minutes} minutes' where id='$ID'`
const ABS = (minutes) => `update identity.session set "createdAt" = now() - interval '${minutes} minutes', "updatedAt" = now(), "expiresAt" = now() + interval '1 hour' where id='$ID'`
await ageCase('3b3.1', 'Idle 29 minutes: still signed in', AGE(29), 'ok')
await ageCase('3b3.2', 'Idle 31 minutes: ended on the next request, row deleted', AGE(31), 'end')
await ageCase('3b3.3', 'Absolute 11 h 59 min (active now): still signed in', ABS(11 * 60 + 59), 'ok')
await ageCase('3b3.4', 'Absolute 12 h 01 min (active now): ended, row deleted', ABS(12 * 60 + 1), 'end')
await ageCase('3b3.5', 'Shared computer, idle 14 minutes: still signed in', AGE(14), 'ok', { shared: true })
await ageCase('3b3.6', 'Shared computer, idle 16 minutes: ended, row deleted', AGE(16), 'end', { shared: true })
await ageCase('3b3.7', 'Not shared, idle 16 minutes: still signed in (the flag shortens only its own sessions)', AGE(16), 'ok')
await ageCase('3b3.8', 'Head of department, idle 31 minutes: ended (same rule for every role)', AGE(31), 'end', { caller: 'HP' })

// ======================================================= FP37-3b (4) revocation on the next request
async function twoSessions(caller = 'FP') { const a = await newSession(caller); const b = await newSession(caller); return { a, b } }
async function expectRevoked(id, label, s, extra = '') {
  const page = await pageState(s.cookie); const api = await apiState(s.cookie); const a1 = await act('exportWorks', ['csv'], s.cookie)
  const b1 = await act('addWork', [{ workType: 'article', title: `Sample after revoke ${id}`, authors: 'A', year: '2024', venue: 'v', doi: '', url: '' }, 'manual'], s.cookie)
  const stored = sql(`select count(*) from identity.publication_candidate where title='Sample after revoke ${id}'`)
  log(id, label, page === 'signed-out' && !api.includes('session') && !okv(a1) && !okv(b1) && stored === '0', `page ${page}, get-session ${api}, read ${errv(a1)}, write ${errv(b1)}, rows written ${stored} ${extra}`)
}
{ // 4a revoke one device
  const { a, b } = await twoSessions()
  const r = await http('POST', '/portal-api/auth/revoke-session', { cookie: a.cookie, json: { token: b.token } })
  await expectRevoked('3b4.1', 'Sign this device out (revoke-session): the other device is signed out on its next request', b, `(call http ${r.status}; caller still ${await pageState(a.cookie)})`)
}
{ // 4b revoke others
  const { a, b } = await twoSessions()
  const r = await http('POST', '/portal-api/auth/revoke-other-sessions', { cookie: a.cookie, json: {} })
  await expectRevoked('3b4.2', 'Sign out every other device: the other device is signed out on its next request', b, `(call http ${r.status}; caller still ${await pageState(a.cookie)})`)
}
{ // 4c everywhere
  const { a, b } = await twoSessions()
  const r = await http('POST', '/portal-api/auth/security/sign-out-everywhere', { cookie: a.cookie, json: {} })
  await expectRevoked('3b4.3a', 'Sign out everywhere: the other device is signed out on its next request', b, `(call http ${r.status})`)
  await expectRevoked('3b4.3b', 'Sign out everywhere: the caller itself is signed out too', a)
}
{ // 4d not me
  const { a, b } = await twoSessions()
  const r = await http('POST', '/portal-api/auth/security/not-me', { cookie: a.cookie, json: {} })
  await expectRevoked('3b4.4a', "This wasn't me: the other device is signed out on its next request", b, `(call http ${r.status} ${r.text.slice(0, 60)})`)
  await expectRevoked('3b4.4b', "This wasn't me: the caller itself is signed out too", a)
  log('3b4.4c', "This wasn't me writes a security alert for the administrator", Number(sql(`select count(*) from identity.security_alert`)) >= 1, `alerts ${sql('select count(*) from identity.security_alert')}`)
}
{ // 4f row deleted
  const { b } = await twoSessions()
  sql(`delete from identity.session where id='${b.id}'`)
  await expectRevoked('3b4.6', 'Session row deleted in the database: the cookie stops working at once', b)
}
{ // 4g suspended
  const s = await newSession('FP')
  const before = await pageState(s.cookie)
  sql(`update identity.account_status set status='suspended' where "userId"='${uid.FP}'`)
  await expectRevoked('3b4.7', 'Account suspended: the cookie stops working on the next request (before: ' + before + ')', s)
  log('3b4.7b', 'Suspended account: its session row was ended', sql(`select count(*) from identity.session where id='${s.id}'`) === '0')
  sql(`update identity.account_status set status='active' where "userId"='${uid.FP}'`)
}
// (4e recovery sign-in is below, in the recovery block)

// ======================================================= FP37-3a guessing
const FPMAIL = `${WHO.FP}@example.invalid`
const WRONG = 'Wrong-password-0123456789'
const bodyOf = (r) => r.text.replace(/\s+/g, ' ').slice(0, 120)
const pw = (email, password, ip) => http('POST', '/portal-api/auth/sign-in/email', { json: { email, password }, ip })
const resetCounters = () => sql(`delete from identity.signin_failure`)
resetCounters()
{ // a1: one address, in a burst
  const ip = freshIp(); const seq = []; let first429 = null
  for (let i = 0; i < 6; i++) { const r = await pw(FPMAIL, WRONG, ip); seq.push(r.status); if (r.status === 429 && !first429) first429 = r }
  const ours = first429 && /too many attempts/.test(first429.text)
  const hdr = first429 ? [...first429.headers].filter(([k]) => /retry/i.test(k)).map(([k, v]) => `${k}: ${v}`).join('; ') : ''
  log('3a1', 'Burst of 6 wrong passwords from one address: 401s first, then 429', seq[0] === 401 && seq.includes(429), `statuses ${seq.join(',')} | first 429 body ${first429 ? bodyOf(first429) : '-'} | speaker: ${ours ? 'our throttle' : 'library limiter'}`)
  log('3a1b', 'Does that first 429 say when to retry? (recorded; the prediction said Retry-After)', null, `retry headers on it: ${hdr || 'none'}`)
}
resetCounters()
{ // a2: many addresses, one account (our per-account counter alone; the library limiter is per address)
  const seq = []; const bodies = []; let ours429 = null
  for (let i = 0; i < 8; i++) { const r = await pw(FPMAIL, WRONG, freshIp()); seq.push(r.status); bodies.push(bodyOf(r)); if (r.status === 429 && !ours429) ours429 = r }
  const i429 = seq.indexOf(429)
  log('3a2b', 'Our own 429 carries Retry-After in whole seconds', /^\d+$/.test(ours429?.headers.get('retry-after') ?? ''), `retry-after ${ours429?.headers.get('retry-after')}`)
  log('3a2', 'Different address for every attempt does not lift the per-account delay', i429 >= 3 && i429 <= 6 && /too many attempts/.test(bodies[i429]), `statuses ${seq.join(',')} | body at first 429: ${bodies[i429] ?? '-'}`)
  const right = await pw(FPMAIL, PASSWORD, freshIp())
  log('3a4', 'The RIGHT password sent during the delay is refused with 429 as well', right.status === 429, `http ${right.status} ${bodyOf(right)}`)
  const pk = await newSession('FP').then(() => 'ok').catch((e) => 'failed: ' + String(e).slice(0, 80))
  log('3a5', 'Passkey sign-in still works while the password is in delay', pk === 'ok', pk)
}
resetCounters()
{ // a3: unknown email, same shape
  const known = []; const unknown = []; const kb = []; const ub = []
  for (let i = 0; i < 8; i++) { const r = await pw(FPMAIL, WRONG, freshIp()); known.push(r.status); kb.push(bodyOf(r)) }
  resetCounters()
  for (let i = 0; i < 8; i++) { const r = await pw('nobody.at.all@example.invalid', WRONG, freshIp()); unknown.push(r.status); ub.push(bodyOf(r)) }
  log('3a3', 'Unknown email: the same statuses and the same bodies as a known email', known.join() === unknown.join() && kb.every((b, i) => b === ub[i]), `known ${known.join(',')} | unknown ${unknown.join(',')} | body known[0] ${kb[0]} | unknown[0] ${ub[0]}`)
}
resetCounters()
{ // a7: one address, 26 different unknown emails, paced under the library's own limit (3 per 10 s) so only our address counter can answer
  const ip = freshIp(); const seq = []; let stop = false
  for (let round = 0; round < 14 && !stop; round++) {
    for (let k = 0; k < 3 && !stop; k++) { const r = await pw(`guess${seq.length}.${Date.now() % 1000}@example.invalid`, WRONG, ip); seq.push(r.status); if (r.status === 429 && /too many attempts/.test(r.text)) stop = true }
    if (!stop) await wait(10400) // the library's own limit forgets an address only after 10 quiet seconds
  }
  const n401 = seq.filter((x) => x === 401).length
  log('3a7', 'One address, a different unknown email each time, in bursts of 3 under the library limit: our per-address delay answers 429 after about 21 failures', seq[seq.length - 1] === 429 && n401 >= 20 && n401 <= 26, `${seq.length} attempts, ${n401} wrong-password answers before our 429; statuses ${seq.join(',')}`)
}
resetCounters()

// ---- recovery guessing (FP, 10 codes read from the enrolment screen)
const RCODE = (i) => fpCodes[i]
const rec = (email, password, code, ip) => http('POST', '/portal-api/auth/recovery/sign-in', { json: { email, password, code }, ip: ip ?? freshIp() })
const attempts = () => sql(`select coalesce(max(failures),0) from identity.recovery_attempt where "userId"='${uid.FP}'`)
const unused = () => Number(sql(`select count(*) from identity.recovery_code where "userId"='${uid.FP}' and "usedAt" is null`))
const sBefore = await newSession('FP')
log('3a6.0', 'Recovery codes were read from the screen (10) and are all unused', fpCodes.length === 10 && unused() === 10, `codes ${fpCodes.length}, unused ${unused()}`)
{
  const r = []
  for (let i = 0; i < 4; i++) r.push((await rec(FPMAIL, WRONG, RCODE(0))).status)
  log('3a6.1', 'Right code but WRONG password, four times: always 401, and nothing is added to the recovery lock', r.every((s) => s === 401) && attempts() === '0', `statuses ${r.join(',')} lock counter ${attempts()} codes unused ${unused()}`)
  resetCounters()
}
{
  const st = []; const bodies = new Set()
  const fire = async (code) => { const r = await rec(FPMAIL, PASSWORD, code); st.push(r.status); bodies.add(bodyOf(r)); return r }
  for (let i = 0; i < 4; i++) await fire(`AAAAA-0000${i}`)
  await wait(1200); await fire('AAAAA-00004')
  const lockCount = attempts()
  await wait(2300)
  const good = await fire(RCODE(0))
  log('3a6.2', 'Right password, five wrong codes: the account locks; the correct code is then refused with the same 401', st.slice(0, 5).every((s) => s === 401) && good.status === 401 && lockCount === '5' && unused() === 10, `statuses ${st.join(',')} lock counter ${lockCount}, codes unused ${unused()}`)
  log('3a6.2b', 'Every failure (wrong code, locked, wrong password) has the same body', bodies.size === 1, [...bodies].join(' || '))
}
{ // lock expires
  resetCounters(); sql(`update identity.recovery_attempt set "windowStart" = now() - interval '20 minutes' where "userId"='${uid.FP}'`)
  const before = Number(sql(`select count(*) from identity.session where "userId"='${uid.FP}'`))
  const ok = await rec(FPMAIL, PASSWORD, RCODE(0))
  const after = Number(sql(`select count(*) from identity.session where "userId"='${uid.FP}'`))
  const newCookie = ok.setCookie.find((x) => x.startsWith('__Host-portal.session_token'))?.split(';')[0]
  log('3a6.3', 'Lock back-dated 20 minutes: the correct code works, uses one code, and ends every older session', ok.status === 200 && unused() === 9 && after === 1 && before > 1, `http ${ok.status}, codes unused ${unused()}, sessions ${before}->${after}`)
  const rawc = ok.setCookie.find((x) => x.startsWith('__Host-portal.session_token')) ?? ''
  log('3b1e', 'Recovery sign-in cookie has the same flags (HttpOnly, Secure, SameSite=Lax, Path=/, no Domain)', /httponly/i.test(rawc) && /secure/i.test(rawc) && /samesite=lax/i.test(rawc) && /path=\//i.test(rawc) && !/domain=/i.test(rawc), rawc.replace(/=[^;]+/, '=<value>').slice(0, 130))
  // the used code cannot be used again
  const again = await rec(FPMAIL, PASSWORD, RCODE(0))
  log('3a6.4', 'The same recovery code a second time is refused', again.status === 401, `http ${again.status}`)
  log('3b4.5', 'Recovery sign-in ended the browser session made before it (the old cookie is signed out) and the new cookie works', (await pageState(sBefore.cookie)) === 'signed-out' && !!newCookie && (await pageState(newCookie)) === 'signed-in', `old ${await pageState(sBefore.cookie)}, new ${newCookie ? await pageState(newCookie) : 'none'}`)
}
resetCounters()

// ======================================================= FP37-3c delegation timing
const sFP = await newSession('FP'); const sHP = await newSession('HP')
const grant = async (days = 14) => act('grantDelegation', [{ delegateEmail: `${WHO.HP}@example.invalid`, sections: ['publications'], days }], sFP.cookie)
const actAs = () => act('exportWorks', ['csv', uid.FP], sHP.cookie)
const dId = () => sql(`select id from identity.delegation where "grantorId"='${uid.FP}' and "delegateId"='${uid.HP}' and "revokedAt" is null order by "createdAt" desc limit 1`)
{
  const g = await grant(14); const before = await actAs()
  log('3c1.0', 'Control: the delegate acts for the grantor while the grant is open', okv(g) && okv(before), `grant ${errv(g)}, act ${errv(before)}`)
  sql(`update identity.delegation set "createdAt" = now() - interval '2 days', "expiresAt" = now() - interval '1 minute' where id='${dId()}'`)
  const after = await actAs(); const pg1 = await http('GET', `/portal/publications?for=${uid.FP}`, { cookie: sHP.cookie })
  log('3c1.1', 'Grant expired a minute ago: the delegate is refused on the next request, same answer as no grant', !okv(after) && errv(after) === 'session' && pg1.status === 404, `act ${errv(after)}, page ${pg1.status}`)
}
{
  const g = await grant(14); const a1 = await actAs()
  const rv = await act('revokeDelegation', [dId()], sFP.cookie); const a2 = await actAs()
  log('3c1.2', 'Grantor withdraws: the delegate is refused on the very next request', okv(g) && okv(a1) && okv(rv) && !okv(a2) && errv(a2) === 'session', `grant ${errv(g)}, before ${errv(a1)}, revoke ${errv(rv)}, after ${errv(a2)}`)
}
{
  const g = await grant(14); const a1 = await actAs()
  sql(`update identity.account_status set status='suspended' where "userId"='${uid.FP}'`)
  const a2 = await actAs()
  sql(`update identity.account_status set status='active' where "userId"='${uid.FP}'`)
  const a3 = await actAs()
  log('3c1.3', 'Grantor suspended: the delegate loses access while it lasts (and gets it back when the account is active again)', okv(g) && okv(a1) && !okv(a2) && okv(a3), `before ${errv(a1)}, suspended ${errv(a2)}, active again ${errv(a3)}`)
  sql(`update identity.delegation set "revokedAt" = now() where "grantorId"='${uid.FP}' and "revokedAt" is null`)
}
{
  const own = await act('grantDelegation', [{ delegateEmail: FPMAIL, sections: ['profile'], days: 5 }], sFP.cookie)
  const unk = await act('grantDelegation', [{ delegateEmail: 'nobody.at.all@example.invalid', sections: ['profile'], days: 5 }], sFP.cookie)
  const d91 = await act('grantDelegation', [{ delegateEmail: `${WHO.HP}@example.invalid`, sections: ['profile'], days: 91 }], sFP.cookie)
  log('3c1.4', 'Grant to oneself, to an unknown address, or for 91 days: refused (recorded answers)', !okv(own) && !okv(d91) && sql(`select count(*) from identity.delegation where "grantorId"='${uid.FP}' and "revokedAt" is null`) === '0', `self ${errv(own)}, unknown ${errv(unk)} (ok means it says yes), 91 days ${errv(d91)}`)
}

// ======================================================= FP37-3c loops (the lookup buttons and "Update my public page")
const dois = []
{
  const t = await act('lookupDoi', ['10.1000/sample.loop.0'], sFP.cookie)
  const N = t.ms > 1500 ? 12 : 40
  const batch = []; for (let i = 1; i <= N; i++) batch.push(act('lookupDoi', [`10.1000/sample.loop.${i}`], sFP.cookie))
  const t0 = performance.now(); const rs = [t, ...(await Promise.all(batch))]; const total = Math.round(performance.now() - t0)
  const codes = rs.map((r) => (r.value && typeof r.value === 'object' ? r.value.error ?? 'ok' : `http${r.status}`)); dois.push(...codes)
  const tally = Object.entries(codes.reduce((m, c) => ((m[c] = (m[c] ?? 0) + 1), m), {})).map(([k, v]) => `${k}:${v}`).join(' ')
  const nBusy = codes.filter((c) => c === 'busy').length, nSrc = codes.filter((c) => c === 'source').length
  const wantBusy = Math.max(0, rs.length - 30)
  log('3c2.1', `DOI lookup called ${rs.length} times in a burst: the first 30 reach the service (no internet here, so each answers its own failure), the rest answer busy`, nSrc === Math.min(30, rs.length) && nBusy === wantBusy, `${tally}; first call ${t.ms} ms, burst ${total} ms`)
}
{ // approve a profile so "Update my public page" has something to send
  const slug = sql(`select slug from people where slug like 'bridge-sqlfill-%' order by slug limit 1`, process.env.CMSDB)
  if (slug) sql(`update identity.account_status set "recordRef"='${slug}' where "userId"='${uid.FP}'`)
  await act('saveProfile', [{ bio: { en: 'Sample bio for the loop test.', ur: '' }, researchInterests: ['sample'], officeLocation: 'room', officeHours: '', orcid: '0000-0002-1825-0097', scholarUrl: '', cvLink: '', visibility: { email: 'hidden', photo: 'hidden' } }], sFP.cookie)
  const sub = await act('submitProfile', [], sFP.cookie)
  const rev = sql(`select rev from identity.profile_draft where "userId"='${uid.FP}'`)
  const dec = await act('decideProfile', [{ subjectId: uid.FP, rev: Number(rev), decision: 'approved' }], sHP.cookie)
  
  { // one shared count for both lookups: right after the DOI burst the ORCID search is busy too
    const r = await act('harvestWorks', [], sFP.cookie)
    log('3c2.2a', 'Harvest and DOI lookup share one count: right after the DOI burst, the ORCID search answers busy', r.value && r.value.error === 'busy', `answer ${r.value ? (r.value.ok ? 'ok' : r.value.error) : 'http' + r.status}`)
    await new Promise((res) => setTimeout(res, 61000)) // the one-minute window clears
  }
  const hbefore = Number(sql(`select count(*) from identity.publication_candidate where "userId"='${uid.FP}'`))
  const hrs = []; for (let i = 0; i < 40; i++) hrs.push(await act('harvestWorks', [], sFP.cookie))
  const hcodes = hrs.map((r) => (r.value && typeof r.value === 'object' ? (r.value.ok ? 'ok' : r.value.error ?? '?') : `http${r.status}`))
  const hafter = Number(sql(`select count(*) from identity.publication_candidate where "userId"='${uid.FP}'`))
  const htally = Object.entries(hcodes.reduce((m, c) => ((m[c] = (m[c] ?? 0) + 1), m), {})).map(([k, v]) => `${k}:${v}`).join(' ')
  const hOk = hcodes.filter((c) => c === 'ok').length, hBusy = hcodes.filter((c) => c === 'busy').length
  log('3c2.2', 'ORCID search called 40 times in a row after the window cleared: 30 answer ok, 10 answer busy, and candidate rows do not multiply', hOk === 30 && hBusy === 10 && hafter <= hbefore + 6, `${htally}; candidate rows ${hbefore}->${hafter}`)

  const siteBefore = fs.existsSync(SITELOG) ? fs.readFileSync(SITELOG, 'utf8').split('\n').filter(Boolean).length : 0
  const rs = []; const t0 = performance.now(); for (let i = 0; i < 30; i++) rs.push(await act('updatePublicPage', [], sFP.cookie)); const total = Math.round(performance.now() - t0)
  const siteAfter = fs.existsSync(SITELOG) ? fs.readFileSync(SITELOG, 'utf8').split('\n').filter(Boolean).length : 0
  const codes = rs.map((r) => (r.value && typeof r.value === 'object' ? (r.value.ok ? r.value.status : r.value.error ?? '?') : `http${r.status}`))
  const tally = Object.entries(codes.reduce((m, c) => ((m[c] = (m[c] ?? 0) + 1), m), {})).map(([k, v]) => `${k}:${v}`).join(' ')
  const sent = codes.filter((c) => c === 'sent').length, unch = codes.filter((c) => c === 'unchanged').length, grew = siteAfter - siteBefore
  log('3c2.3', '"Update my public page" pressed 30 times in a row: at most one reaches the public site, the rest answer unchanged', sent <= 1 && sent + unch === 30 && grew <= 1, `setup: submit ${errv(sub)}, decide ${errv(dec)}; results ${tally}; ${total} ms; stand-in site log lines ${siteBefore}->${siteAfter}`)
  { // after the gap, a press goes through again
    await new Promise((res) => setTimeout(res, 10500))
    const r = await act('updatePublicPage', [], sFP.cookie)
    log('3c2.4', 'Control: after the 10 s gap the button sends again', r.value && r.value.ok && r.value.status === 'sent', `answer ${r.value ? (r.value.ok ? r.value.status : r.value.error) : 'http' + r.status}`)
  }
}

// ======================================================= FP37-3c invitation and claim-link guessing
{
  const claimPath = (t) => `/portal/claim/${t}`
  const visible = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  const mk = (state) => {
    const token = Buffer.from(`${state}-${Date.now()}-${Math.random()}`).toString('base64url').padEnd(43, 'x').slice(0, 43)
    const cols = { used: `"usedAt" = now() - interval '1 hour'`, revoked: `"revokedAt" = now() - interval '1 hour'`, expired: `"expiresAt" = now() - interval '1 hour'`, open: `"createdAt" = "createdAt"` }
    sql(`insert into identity.invitation ("tokenHash","recordRef","email","name","department","createdAt","expiresAt") values ('${sha(token)}','sample-claim-${state}','${state}.claim@example.invalid','Sample Person (${state})','Physics', now() - interval '2 days', now() + interval '1 day')`)
    sql(`update identity.invitation set ${cols[state]} where "tokenHash"='${sha(token)}'`)
    return token
  }
  const tokens = { used: mk('used'), revoked: mk('revoked'), expired: mk('expired'), open: mk('open') }
  const users0 = sql('select count(*) from identity."user"')
  const rnd = () => Buffer.from(Array.from({ length: 32 }, () => Math.floor(Math.random() * 256))).toString('base64url')
  const shapes = ['', 'x', 'a'.repeat(42), 'a'.repeat(44), 'a'.repeat(500), '../../etc/passwd', '%2e%2e%2f', 'a'.repeat(43) + '%00', "'; drop table identity.invitation; --", '<script>alert(1)</script>', 'A'.repeat(21) + '=' + 'A'.repeat(21), 'é'.repeat(43)]
  const results = {}; let maxMs = 0
  const get = async (label, t) => { const r = await http('GET', claimPath(t)); maxMs = Math.max(maxMs, r.ms); results[label] = { status: r.status, text: sha(visible(r.text)).slice(0, 12), len: visible(r.text).length }; return r }
  for (const k of ['used', 'revoked', 'expired']) await get(k, tokens[k])
  const rr = []; for (let i = 0; i < 100; i++) { const r = await http('GET', claimPath(rnd())); maxMs = Math.max(maxMs, r.ms); rr.push(`${r.status}:${sha(visible(r.text)).slice(0, 12)}`) }
  const ss = []; for (const s of shapes) { const r = await http('GET', `/portal/claim/${encodeURIComponent(s)}`); maxMs = Math.max(maxMs, r.ms); ss.push(`${r.status}:${sha(visible(r.text)).slice(0, 12)}`) }
  const openPage = await get('open', tokens.open)
  const distinct = new Set([...Object.entries(results).filter(([k]) => k !== 'open').map(([, v]) => `${v.status}:${v.text}`), ...rr])
  log('3c3.1', '100 random well-formed tokens and a used, a withdrawn and an expired one all get the same page', distinct.size === 1, `distinct answers ${distinct.size}: ${[...distinct].slice(0, 3).join(' | ')}; slowest ${maxMs} ms`)
  log('3c3.2', `${shapes.length} malformed tokens (empty, short, long, traversal, SQL, markup, bad encoding) never answer 5xx and never create an account`, ss.every((s) => !/^5/.test(s)) && sql('select count(*) from identity."user"') === users0, `answers ${[...new Set(ss)].join(' | ')}`)
  log('3c3.3', 'Control: the open invitation shows a different page (the claim form)', `${openPage.status}:${sha(visible(openPage.text)).slice(0, 12)}` !== [...distinct][0] && /Sample Person|Create|password/i.test(visible(openPage.text)), `open page text starts: ${visible(openPage.text).slice(0, 100)}`)
  const cl = []
  for (const k of ['used', 'revoked', 'expired']) { const r = await act('claimAccount', [tokens[k], 'Sample-password-for-claim-01'], undefined); cl.push(`${k}:${errv(r)}`) }
  const rnd2 = await act('claimAccount', [rnd(), 'Sample-password-for-claim-01'], undefined)
  cl.push(`random:${errv(rnd2)}`)
  const vals = cl.map((c) => c.split(':')[1])
  log('3c3.4', 'The claim action gives the same answer for used, withdrawn, expired and unknown tokens, and creates no account', new Set(vals).size === 1 && sql('select count(*) from identity."user"') === users0, `${cl.join(', ')}; users ${users0}->${sql('select count(*) from identity."user"')}`)
}

// ---------- write results
const summary = { pass: R.filter((r) => r.pass === true).length, fail: R.filter((r) => r.pass === false).length, recorded: R.filter((r) => r.pass === null).length }
fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), summary, results: R }, null, 1))
console.log('SUMMARY', JSON.stringify(summary))
await browser.close()
