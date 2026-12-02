/**
 * Pre-demo readiness check (FP-29). Pure decision rules plus a runner that takes any `fetch`-like function, so it can be tested without a
 * network. It only ever sends GET requests, never sends credentials or cookies, and never follows a redirect (the redirect itself is the answer).
 */
export type Reply = { status: number; location: string | null; body: string; headers: Record<string, string>; ms: number }
export type Failure = { error: string; ms: number }
export type Outcome = { id: string; label: string; level: 'pass' | 'warn' | 'fail'; detail: string; ms: number | null }

export type FetchLike = (url: string, init: { method: 'GET'; redirect: 'manual'; signal: AbortSignal; headers: Record<string, string> }) => Promise<{
  status: number
  headers: { get(name: string): string | null }
  text(): Promise<string>
}>

type Rule = (r: Reply) => string | null // null: fine, else the reason it is not
type Probe = { id: string; label: string; path: string; hard: boolean; rule: Rule }

const refusesUnsigned: Rule = (r) => {
  if (r.status >= 500) return `server error ${r.status}`
  if (r.status >= 300 && r.status < 400) return r.location?.includes('/portal/sign-in') ? null : `redirected to ${r.location ?? 'nowhere'}, not to sign-in`
  if (r.status === 404) return null
  return `an unsigned visitor got ${r.status}; expected a redirect to sign-in or not found`
}

export const PROBES: readonly Probe[] = [
  { id: 'sign-in', label: 'Sign-in page opens', path: '/portal/sign-in', hard: true, rule: (r) => (r.status === 200 && /sign in/i.test(r.body) ? null : `status ${r.status}${r.status === 200 ? ', no "Sign in" text' : ''}`) },
  { id: 'banner', label: 'Sample banner is on the page', path: '/portal/sign-in', hard: true, rule: (r) => (r.body.includes('Sample portal for demonstration') ? null : 'the "Sample portal for demonstration" banner is missing') },
  { id: 'health', label: 'Portal is on and reaches its database', path: '/portal-api/health', hard: true, rule: (r) => (r.status === 200 && /"ok"\s*:\s*true/.test(r.body) ? null : `status ${r.status}${r.status === 404 ? ' (the portal is switched off on this address)' : r.status === 503 ? ' (the database did not answer)' : ''}`) },
  { id: 'home-unsigned', label: 'Portal home sends a visitor to sign-in', path: '/portal', hard: true, rule: refusesUnsigned },
  { id: 'articles-unsigned', label: 'Articles page sends a visitor to sign-in', path: '/portal/articles', hard: true, rule: refusesUnsigned },
  { id: 'review-unsigned', label: 'Article review page refuses a visitor', path: '/portal/articles/review', hard: true, rule: refusesUnsigned },
  { id: 'registrar-unsigned', label: 'Registrar pages refuse a visitor', path: '/portal/registrar', hard: true, rule: refusesUnsigned },
  { id: 'headers', label: 'Basic security headers on the sign-in page', path: '/portal/sign-in', hard: false, rule: (r) => {
      const miss = ['x-content-type-options', 'referrer-policy'].filter((h) => !(h in r.headers))
      return miss.length === 0 ? null : `missing ${miss.join(', ')}`
    } },
]

export const SLOW_MS = 2500

/** Runs every probe, then asks the health endpoint three more times to see how fast the database answers once awake. */
export async function runChecks(origin: string, doFetch: FetchLike, clock: () => number = Date.now): Promise<Outcome[]> {
  const base = origin.replace(/\/+$/, '')
  const get = async (path: string): Promise<Reply | Failure> => {
    const t = clock()
    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), 20000)
    try {
      const res = await doFetch(base + path, { method: 'GET', redirect: 'manual', signal: ctl.signal, headers: { accept: 'text/html,application/json' } })
      const body = await res.text()
      const headers: Record<string, string> = {}
      for (const h of ['x-content-type-options', 'referrer-policy', 'content-security-policy', 'strict-transport-security']) {
        const v = res.headers.get(h)
        if (v !== null) headers[h] = v
      }
      return { status: res.status, location: res.headers.get('location'), body, headers, ms: clock() - t }
    } catch (e) {
      return { error: e instanceof Error && e.name === 'AbortError' ? 'no answer in 20 seconds' : e instanceof Error ? e.message : 'request failed', ms: clock() - t }
    } finally {
      clearTimeout(timer)
    }
  }
  const out: Outcome[] = []
  for (const p of PROBES) {
    const r = await get(p.path)
    if ('error' in r) out.push({ id: p.id, label: p.label, level: p.hard ? 'fail' : 'warn', detail: r.error, ms: r.ms })
    else {
      const why = p.rule(r)
      out.push({ id: p.id, label: p.label, level: why === null ? 'pass' : p.hard ? 'fail' : 'warn', detail: why ?? `status ${r.status}`, ms: r.ms })
    }
  }
  const times: number[] = []
  for (let i = 0; i < 3; i++) {
    const r = await get('/portal-api/health')
    if ('error' in r || r.status !== 200) {
      out.push({ id: 'speed', label: 'Database answers quickly once awake', level: 'fail', detail: 'error' in r ? r.error : `status ${r.status}`, ms: r.ms })
      return out
    }
    times.push(r.ms)
  }
  const slow = Math.max(...times)
  out.push({ id: 'speed', label: 'Database answers quickly once awake', level: slow > SLOW_MS ? 'warn' : 'pass', detail: `three answers in ${times.join(', ')} ms${slow > SLOW_MS ? ` (over ${SLOW_MS} ms: open the sign-in page a few minutes before the demo)` : ''}`, ms: slow })
  return out
}

export function summarise(outcomes: Outcome[]): { ready: boolean; text: string } {
  const mark = { pass: 'PASS', warn: 'WARN', fail: 'FAIL' } as const
  const lines = outcomes.map((o) => `${mark[o.level]}  ${o.label}: ${o.detail}${o.ms !== null && o.level !== 'pass' ? '' : o.ms !== null ? ` (${o.ms} ms)` : ''}`)
  const ready = outcomes.every((o) => o.level !== 'fail')
  const warns = outcomes.filter((o) => o.level === 'warn').length
  return { ready, text: [...lines, '', ready ? `READY${warns ? ` (${warns} warning${warns === 1 ? '' : 's'})` : ''}` : 'NOT READY'].join('\n') }
}

/** Only an https address or a local one: the check is for a deployed portal or a local run, never an arbitrary site. */
export function acceptableOrigin(raw: string): URL | null {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    return null
  }
  const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
  if (u.protocol !== 'https:' && !(u.protocol === 'http:' && local)) return null
  if (u.username || u.password || u.search || u.hash || (u.pathname !== '/' && u.pathname !== '')) return null
  return u
}
