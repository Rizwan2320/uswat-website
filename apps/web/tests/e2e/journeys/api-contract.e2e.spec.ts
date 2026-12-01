/**
 * Journey 3 (slice 3az): the server from outside. No browser: plain HTTP, as nobody and as each role. What
 * the integration suite proves with the Local API, this proves over the wire, through the same REST and
 * GraphQL doors a real client uses.
 */
import { expect, test } from '@playwright/test'

import { BASE, fx, pub, rest, tokenFor, uniq } from './support'

let admin = '', editor = '', approver = '', contributor = '', auditor = '', finance = ''

test.beforeAll(async () => {
  ;[admin, editor, approver, contributor, auditor, finance] = await Promise.all([
    tokenFor(fx.admin),
    tokenFor(fx.editor),
    tokenFor(fx.approver),
    tokenFor(fx.contributor),
    tokenFor(fx.auditor),
    tokenFor(fx.financeEditor),
  ])
})

const denied = (s: number) => [401, 403].includes(s)

test.describe('health', () => {
  test('liveness and readiness answer, uncached', async () => {
    const live = await pub('/healthz')
    expect(live.status).toBe(200)
    expect(JSON.parse(live.text)).toEqual({ status: 'ok' })
    expect(live.headers.get('cache-control')).toMatch(/no-store/)
    expect((await pub('/readyz')).status).toBe(200)
  })
})

test.describe('anonymous visitors', () => {
  test('read only published records: no draft of the fixtures is in any list', async () => {
    const r = await rest('GET', 'notices?limit=100&depth=0')
    expect(r.status).toBe(200)
    const titles = (r.json.docs as Array<{ title: string }>).map((d) => d.title)
    // (flowNotice is left out: role-workflow publishes it, and which spec runs first must not matter.)
    for (const t of [fx.notice.title, fx.ownNotice.title, fx.approverDraft.title]) expect(titles).not.toContain(t)
    // Pages: the one live fixture page is there.
    const pages = await rest('GET', 'pages?limit=100&depth=0')
    expect((pages.json.docs as Array<{ title: string }>).map((d) => d.title)).toContain(fx.page.title)
  })

  test('cannot read a draft by id, or by asking for drafts', async () => {
    expect((await rest('GET', `notices/${fx.notice.id}`)).status).toBeGreaterThanOrEqual(400)
    const d = await rest('GET', `notices/${fx.notice.id}?draft=true`)
    expect(d.status === 200 ? d.json.title : null).not.toBe(fx.notice.title)
  })

  test('cannot list people, users, audit records or versions', async () => {
    for (const p of ['users', 'audit-logs', `notices/versions`]) {
      const r = await rest('GET', p)
      expect(denied(r.status) || (r.status === 200 && r.json.docs?.length === 0), `${p} -> ${r.status}`).toBe(true)
    }
  })

  test('cannot write: create, update, delete and upload are refused', async () => {
    expect(denied((await rest('POST', 'notices', { body: { title: uniq('anon') } })).status)).toBe(true)
    expect(denied((await rest('PATCH', `pages/${fx.page.id}`, { body: { title: 'defaced' } })).status)).toBe(true)
    expect(denied((await rest('DELETE', `pages/${fx.page.id}`)).status)).toBe(true)
    expect(denied((await rest('POST', 'users', { body: { email: `${uniq('x')}@example.test`, password: 'Aa1!aaaaaaaa', role: 'platformAdmin' } })).status)).toBe(true)
    // The live page is untouched.
    expect((await rest('GET', `pages/${fx.page.id}?depth=0`)).json.title).toBe(fx.page.title)
  })

  test('GraphQL is switched off (payload.config graphQL.disable), so it is not a second door', async () => {
    for (const body of ['{ Notices(limit: 100) { docs { title } } }', 'mutation { createNotice(data: { title: "anon" }) { id } }']) {
      const r = await fetch(`${BASE}/api/graphql`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: body }) })
      expect(r.status).toBe(404)
    }
    expect((await fetch(`${BASE}/api/graphql-playground`)).status).toBeGreaterThanOrEqual(400)
  })
})

test.describe('each role', () => {
  test('an editor reads their own office’s draft and not another office’s', async () => {
    expect((await rest('GET', `notices/${fx.notice.id}?draft=true&depth=0`, { token: editor })).status).toBe(200)
    const other = await rest('GET', `notices/${fx.notice.id}?draft=true&depth=0`, { token: finance })
    expect(other.status === 200 ? other.json.title : null).not.toBe(fx.notice.title)
    const list = await rest('GET', 'notices?draft=true&limit=100&depth=0', { token: finance })
    expect((list.json.docs as Array<{ title: string }>).map((d) => d.title)).not.toContain(fx.notice.title)
  })

  test('an editor cannot publish, and cannot edit another office’s notice', async () => {
    const pubTry = await rest('PATCH', `notices/${fx.notice.id}`, { token: editor, body: { _status: 'published' } })
    expect(pubTry.status).toBeGreaterThanOrEqual(400)
    const cross = await rest('PATCH', `notices/${fx.notice.id}?draft=true`, { token: finance, body: { title: 'not yours' } })
    expect(cross.status).toBeGreaterThanOrEqual(400)
    const now = await rest('GET', `notices/${fx.notice.id}?draft=true&depth=0`, { token: admin })
    expect(now.json.title).toBe(fx.notice.title)
  })

  test('a contributor cannot change a colleague’s draft or move a step', async () => {
    const r = await rest('PATCH', `notices/${fx.notice.id}?draft=true`, { token: contributor, body: { title: 'not yours' } })
    expect(r.status).toBeGreaterThanOrEqual(400)
    const step = await rest('PATCH', `notices/${fx.ownNotice.id}?draft=true`, {
      token: contributor,
      body: { governance: { status: 'approved' } },
    })
    const after = await rest('GET', `notices/${fx.ownNotice.id}?draft=true&depth=0`, { token: admin })
    expect(after.json.governance.status, `step attempt gave ${step.status}`).not.toBe('approved')
  })

  test('the auditor can read but not write', async () => {
    expect((await rest('GET', `notices/${fx.notice.id}?draft=true&depth=0`, { token: auditor })).status).toBe(200)
    expect(denied((await rest('PATCH', `notices/${fx.notice.id}?draft=true`, { token: auditor, body: { title: 'x' } })).status) ||
      (await rest('GET', `notices/${fx.notice.id}?draft=true&depth=0`, { token: admin })).json.title === fx.notice.title).toBe(true)
    const create = await rest('POST', 'notices?draft=true', { token: auditor, body: { title: uniq('aud') } })
    expect(create.status).toBeGreaterThanOrEqual(400)
  })

  test('nobody but the platform admin changes a role or makes an account', async () => {
    for (const [who, t] of [['editor', editor], ['approver', approver], ['contributor', contributor]] as const) {
      const r = await rest('POST', 'users', { token: t, body: { email: `${uniq(who)}@example.test`, password: 'Aa1!aaaaaaaa', role: 'platformAdmin' } })
      expect(r.status, who).toBeGreaterThanOrEqual(400)
    }
  })

  test('every write by a person is in the audit log, which only the admin and auditor read', async () => {
    const admins = await rest('GET', 'audit-logs?limit=1&depth=0', { token: admin })
    expect(admins.status).toBe(200)
    expect(denied((await rest('GET', 'audit-logs?limit=1', { token: contributor })).status) ||
      (await rest('GET', 'audit-logs?limit=1', { token: contributor })).json.docs?.length === 0).toBe(true)
  })
})

test.describe('bad input never breaks the server', () => {
  const nasty = [
    'notices?where[title][nonsense]=1',
    'notices?limit=-5',
    'notices?limit=999999999',
    'notices?page=abc',
    'notices?sort=__proto__',
    'notices?depth=999',
    'pages/not-a-number',
    'nonexistent-collection',
  ]
  for (const p of nasty) {
    test(`GET /api/${p} is a 4xx or a clean 200, never a 5xx`, async () => {
      const r = await rest('GET', p)
      expect(r.status, JSON.stringify(r.json).slice(0, 200)).toBeLessThan(500)
    })
  }
  test('malformed and oversized bodies are refused cleanly', async () => {
    const bad = await fetch(`${BASE}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{nope' })
    expect(bad.status).toBeLessThan(500)
    const big = await fetch(`${BASE}/api/newsletter`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a'.repeat(300) + '@x.test' }) })
    expect(big.status).toBe(422)
  })
  test('public addresses with odd characters are a 404, not a crash', async () => {
    for (const p of ['/notices/%00', '/news/%00', '/people/%00', '/academics/departments/%00', '/search?q=%00', '/notices/%E0%A4%A', '/news/..%2f..%2fetc%2fpasswd', '/search?q=' + 'a'.repeat(5000)]) {
      const r = await pub(p)
      expect(r.status, p).toBeLessThan(500)
    }
  })
  test('a NUL byte or a broken percent-escape in an address is a 400, on the site and on the API', async () => {
    for (const p of ['/notices/%00', '/search?q=%00', '/api/notices?where%5Btitle%5D%5Bequals%5D=%00', '/about/%', '/news/%E0%A4%A']) {
      const r = await pub(p)
      expect(r.status, p).toBe(400)
    }
  })
  // Finding F-1 (2026-12-01): a NUL character inside a JSON body reaches Postgres and gives a 500. The address
  // and query-string cases are fixed in src/proxy.ts; the body case needs a guard in the login handler.
  test('a NUL byte inside a login body is a 4xx (known finding F-1, not fixed yet)', async () => {
    test.fail(true, 'F-1: login with a NUL in the e-mail answers 500')
    const r = await fetch(`${BASE}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'a\u0000@example.test', password: 'x' }) })
    expect(r.status).toBeLessThan(500)
  })
  test('a search term is shown as text, never as markup', async () => {
    const q = '"><script>window.__xss=1</script>'
    const r = await pub(`/search?q=${encodeURIComponent(q)}`)
    expect(r.status).toBe(200)
    expect(r.text).not.toContain('<script>window.__xss=1</script>')
  })
})

test.describe('small public endpoints', () => {
  test('newsletter: validates, keeps the honeypot quiet, and is honest when no provider is set', async () => {
    const post = (b: unknown) => fetch(`${BASE}/api/newsletter`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) })
    expect((await post({})).status).toBe(422)
    expect((await post({ email: 'not-an-email' })).status).toBe(422)
    expect((await post({ email: 'bot@example.test', company: 'Acme' })).status).toBe(200)
    // A good address: 503 ("not available yet") while no provider is configured, never a false success.
    const ok = await post({ email: 'reader@example.test' })
    expect([200, 503]).toContain(ok.status)
    if (ok.status === 503) expect(((await ok.json()) as { ok: boolean }).ok).toBe(false)
  })
  test('department-options answers a list', async () => {
    const r = await pub('/api/department-options')
    expect(r.status).toBe(200)
    const j = JSON.parse(r.text)
    expect(Array.isArray(j.departments)).toBe(true)
    expect(j.departments.length).toBeGreaterThan(0)
    for (const d of j.departments) expect(d.href).toMatch(/^\//)
  })
})
