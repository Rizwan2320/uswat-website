import { describe, expect, it } from 'vitest'

import { acceptableOrigin, PROBES, runChecks, summarise, type FetchLike } from '@/modules/portal/demo/predemo'

type Route = { status: number; body?: string; location?: string; headers?: Record<string, string> }
const fake = (routes: Record<string, Route>, calls: { url: string; method: string; headers: Record<string, string> }[] = []): FetchLike => async (url, init) => {
  calls.push({ url, method: init.method, headers: init.headers })
  const path = new URL(url).pathname
  const r = routes[path] ?? { status: 404, body: 'not found' }
  const h: Record<string, string> = { ...(r.headers ?? {}), ...(r.location ? { location: r.location } : {}) }
  return { status: r.status, headers: { get: (n: string) => h[n.toLowerCase()] ?? null }, text: async () => r.body ?? '' }
}
const GOOD_HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' }
const healthy: Record<string, Route> = {
  '/portal/sign-in': { status: 200, body: 'Sample portal for demonstration. Sign in', headers: GOOD_HEADERS },
  '/portal-api/auth/get-session': { status: 200, body: 'null' },
  '/portal': { status: 307, location: '/portal/sign-in' },
  '/portal/articles': { status: 307, location: '/portal/sign-in?next=/portal/articles' },
  '/portal/articles/review': { status: 307, location: '/portal/sign-in' },
  '/portal/registrar': { status: 404 },
}

describe('pre-demo check', () => {
  it('says READY for a healthy portal and shows timings', async () => {
    const out = await runChecks('https://portal.example.test/', fake(healthy))
    expect(out.every((o) => o.level === 'pass')).toBe(true)
    const s = summarise(out)
    expect(s.ready).toBe(true)
    expect(s.text).toContain('READY')
    expect(s.text).toMatch(/\d+ ms/)
  })
  it('sends only GET, no cookies or credentials, and never follows a redirect', async () => {
    const calls: { url: string; method: string; headers: Record<string, string> }[] = []
    await runChecks('https://portal.example.test', fake(healthy, calls))
    expect(calls.length).toBe(PROBES.length + 3)
    for (const c of calls) {
      expect(c.method).toBe('GET')
      expect(Object.keys(c.headers).map((k) => k.toLowerCase())).not.toContain('cookie')
      expect(Object.keys(c.headers).map((k) => k.toLowerCase())).not.toContain('authorization')
    }
  })
  it('says NOT READY when the sign-in page is a server error', async () => {
    const s = summarise(await runChecks('https://p.example.test', fake({ ...healthy, '/portal/sign-in': { status: 500 } })))
    expect(s.ready).toBe(false)
    expect(s.text).toContain('NOT READY')
    expect(s.text).toContain('FAIL  Sign-in page opens')
  })
  it('says NOT READY when the banner is missing, because a demo page must say Sample', async () => {
    const s = summarise(await runChecks('https://p.example.test', fake({ ...healthy, '/portal/sign-in': { status: 200, body: 'Sign in', headers: GOOD_HEADERS } })))
    expect(s.ready).toBe(false)
    expect(s.text).toContain('banner is missing')
  })
  it('fails when an unsigned visitor is shown a protected page, or sent somewhere else', async () => {
    const open = summarise(await runChecks('https://p.example.test', fake({ ...healthy, '/portal/registrar': { status: 200, body: 'Registrar' } })))
    expect(open.ready).toBe(false)
    expect(open.text).toContain('an unsigned visitor got 200')
    const wrong = summarise(await runChecks('https://p.example.test', fake({ ...healthy, '/portal': { status: 307, location: 'https://elsewhere.example/' } })))
    expect(wrong.ready).toBe(false)
  })
  it('only warns about missing security headers', async () => {
    const s = summarise(await runChecks('https://p.example.test', fake({ ...healthy, '/portal/sign-in': { status: 200, body: 'Sample portal for demonstration. Sign in' } })))
    expect(s.ready).toBe(true)
    expect(s.text).toContain('WARN')
    expect(s.text).toContain('READY (1 warning)')
  })
  it('fails when the sign-in service errors, and warns when the database is slow', async () => {
    expect(summarise(await runChecks('https://p.example.test', fake({ ...healthy, '/portal-api/auth/get-session': { status: 500 } }))).ready).toBe(false)
    let t = 0
    const slowClock = () => (t += 3000)
    const s = summarise(await runChecks('https://p.example.test', fake(healthy), slowClock))
    expect(s.ready).toBe(true)
    expect(s.text).toContain('WARN')
    expect(s.text).toContain('open the sign-in page a few minutes before')
  })
  it('reports an unreachable server as NOT READY instead of crashing', async () => {
    const down: FetchLike = async () => { throw new Error('connect ECONNREFUSED') }
    const s = summarise(await runChecks('http://localhost:9', down))
    expect(s.ready).toBe(false)
    expect(s.text).toContain('ECONNREFUSED')
  })
  it('accepts only https addresses, or http on this machine, with no path, login or query', () => {
    expect(acceptableOrigin('https://uswat-faculty-portal.vercel.app')?.origin).toBe('https://uswat-faculty-portal.vercel.app')
    expect(acceptableOrigin('http://localhost:3000')?.origin).toBe('http://localhost:3000')
    for (const bad of ['http://example.com', 'ftp://x.test', 'https://u:p@x.test', 'https://x.test/path', 'https://x.test/?a=1', 'not a url', 'javascript:alert(1)']) expect(acceptableOrigin(bad)).toBeNull()
  })
})
