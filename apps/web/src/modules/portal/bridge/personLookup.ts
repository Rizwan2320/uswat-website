/**
 * Asks the public site one question over the signed bridge (ADR-0029, ADR-0036): is there a People page with this address, and in which
 * department? The portal never reads the site's data directly. The answer carries a department name and nothing else, and a bad
 * signature gets the same empty 404 as every other bridge route. Called from a server action only, never from a page render.
 */
import { signRequest } from './signing'
import { SEND_TIMEOUT_MS, type BridgeConfig } from './sender'

export const PERSON_PATH = '/api/portal/person'
const SLUG = /^[A-Za-z0-9_-]{1,64}$/
const MAX_ANSWER = 2000

export type PersonQuery = { subject: string }
/** `departmentKey` is the department's short identifier on the public site (its slug), the same as the portal's department key. Optional so an older site still answers. */
export type PersonAnswer = { found: boolean; department: string | null; departmentKey?: string | null }

const DEPARTMENT_KEY = /^[a-z0-9][a-z0-9-]{0,80}$/
export type LookupResult = { ok: true; person: PersonAnswer } | { ok: false; reason: 'config' | 'network' | 'rejected' | 'server' }

/** The question is one field, the page address; anything else is refused. */
export function parsePersonQuery(raw: unknown): PersonQuery | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (Object.keys(o).length !== 1 || typeof o.subject !== 'string' || !SLUG.test(o.subject)) return null
  return { subject: o.subject }
}

export function parsePersonAnswer(raw: unknown): PersonAnswer | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (typeof o.found !== 'boolean') return null
  const d = o.department
  if (d !== null && (typeof d !== 'string' || d.length > 200)) return null
  if (!o.found && d !== null) return null
  const k = o.departmentKey
  const key = typeof k === 'string' && DEPARTMENT_KEY.test(k) && o.found ? k : null
  return { found: o.found, department: d as string | null, departmentKey: key }
}

export async function lookupPerson(config: BridgeConfig | null, subject: string, fetchImpl: typeof fetch = fetch, now: number = Date.now()): Promise<LookupResult> {
  if (!config) return { ok: false, reason: 'config' }
  if (!SLUG.test(subject)) return { ok: false, reason: 'rejected' }
  const body = JSON.stringify({ subject })
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), SEND_TIMEOUT_MS)
  try {
    const res = await fetchImpl(`${config.siteUrl}${PERSON_PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...signRequest(config.secret, body, now) },
      body,
      signal: ctl.signal,
      redirect: 'error',
    })
    if (!res.ok) return { ok: false, reason: res.status >= 500 ? 'server' : 'rejected' }
    const text = await res.text()
    if (text.length > MAX_ANSWER) return { ok: false, reason: 'server' }
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      return { ok: false, reason: 'server' }
    }
    const person = parsePersonAnswer(json)
    return person ? { ok: true, person } : { ok: false, reason: 'server' }
  } catch {
    return { ok: false, reason: 'network' }
  } finally {
    clearTimeout(timer)
  }
}
