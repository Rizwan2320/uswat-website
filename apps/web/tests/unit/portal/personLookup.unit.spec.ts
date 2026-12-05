/** FP-35 / ADR-0036: the portal asks the public site about one People page over the signed bridge. */
import { describe, expect, it } from 'vitest'

import { lookupPerson, parsePersonAnswer, parsePersonQuery, PERSON_PATH } from '../../../src/modules/portal/bridge/personLookup'
import { personDepartment } from '../../../src/modules/portal/bridge/personRecord'
import { HEADER_SIG, HEADER_TIME, verifyRequest } from '../../../src/modules/portal/bridge/signing'

const SECRET = 's'.repeat(40)
const config = { siteUrl: 'https://site.test', secret: SECRET }
const reply = (status: number, body: unknown) => (async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status })) as unknown as typeof fetch

describe('the question and the answer', () => {
  it('accepts only one field, a plain page address', () => {
    expect(parsePersonQuery({ subject: 'sample-person-31' })).toEqual({ subject: 'sample-person-31' })
    for (const bad of [null, [], {}, { subject: '' }, { subject: 'a b' }, { subject: 'x'.repeat(65) }, { subject: 5 }, { subject: 'ok', extra: 1 }, 'text']) expect(parsePersonQuery(bad)).toBeNull()
  })
  it('accepts an answer that is found with a department or not found with none, and nothing else', () => {
    expect(parsePersonAnswer({ found: true, department: 'Physics' })).toEqual({ found: true, department: 'Physics', departmentKey: null })
    expect(parsePersonAnswer({ found: true, department: 'Computer and Software Technology (DCST)', departmentKey: 'dcst' })).toEqual({ found: true, department: 'Computer and Software Technology (DCST)', departmentKey: 'dcst' })
    for (const k of ['Not A Slug', '-x', 5, 'x'.repeat(90), '']) expect(parsePersonAnswer({ found: true, department: 'Physics', departmentKey: k })?.departmentKey).toBeNull()
    expect(parsePersonAnswer({ found: false, department: null, departmentKey: 'dcst' })?.departmentKey).toBeNull()
    expect(parsePersonAnswer({ found: true, department: null })).toEqual({ found: true, department: null, departmentKey: null })
    expect(parsePersonAnswer({ found: false, department: null })).toEqual({ found: false, department: null, departmentKey: null })
    for (const bad of [null, {}, { found: 'yes' }, { found: false, department: 'Physics' }, { found: true, department: 5 }, { found: true, department: 'x'.repeat(201) }]) expect(parsePersonAnswer(bad)).toBeNull()
  })
})

describe('asking the site', () => {
  it('sends a signed request the site accepts, to the fixed path', async () => {
    let seen: { url: string; body: string; headers: Headers } | null = null
    const f = (async (url: string, init: RequestInit) => { seen = { url, body: String(init.body), headers: new Headers(init.headers) }; return new Response(JSON.stringify({ found: true, department: 'Physics' })) }) as unknown as typeof fetch
    const r = await lookupPerson(config, 'sample-person-31', f, 1_790_000_000_000)
    expect(r).toEqual({ ok: true, person: { found: true, department: 'Physics', departmentKey: null } })
    expect(seen!.url).toBe('https://site.test' + PERSON_PATH)
    expect(seen!.body).toBe('{"subject":"sample-person-31"}')
    expect(seen!.headers.get(HEADER_SIG)).toBeTruthy()
    expect(seen!.headers.get(HEADER_TIME)).toBeTruthy()
    expect(verifyRequest(SECRET, seen!.body, seen!.headers, 1_790_000_000_000)).toBe(true)
    expect(verifyRequest('x'.repeat(40), seen!.body, seen!.headers, 1_790_000_000_000)).toBe(false)
  })
  it('answers "not found" as an answer, not as a failure', async () => {
    expect(await lookupPerson(config, 'nobody-here', reply(200, { found: false, department: null }))).toEqual({ ok: true, person: { found: false, department: null, departmentKey: null } })
  })
  it('does not ask without a bridge setting, or for a bad address', async () => {
    let called = 0
    const f = (async () => { called += 1; return new Response('{}') }) as unknown as typeof fetch
    expect(await lookupPerson(null, 'sample-person-31', f)).toEqual({ ok: false, reason: 'config' })
    expect(await lookupPerson(config, 'bad address!', f)).toEqual({ ok: false, reason: 'rejected' })
    expect(called).toBe(0)
  })
  it('reports a rejection, a server fault, a network fault and a garbled or oversized answer as failures', async () => {
    expect(await lookupPerson(config, 'a', reply(404, ''))).toEqual({ ok: false, reason: 'rejected' })
    expect(await lookupPerson(config, 'a', reply(500, ''))).toEqual({ ok: false, reason: 'server' })
    expect(await lookupPerson(config, 'a', (async () => { throw new Error('down') }) as unknown as typeof fetch)).toEqual({ ok: false, reason: 'network' })
    expect(await lookupPerson(config, 'a', reply(200, 'not json'))).toEqual({ ok: false, reason: 'server' })
    expect(await lookupPerson(config, 'a', reply(200, { found: 'maybe' }))).toEqual({ ok: false, reason: 'server' })
    expect(await lookupPerson(config, 'a', reply(200, 'x'.repeat(3000)))).toEqual({ ok: false, reason: 'server' })
  })
})

describe('the site’s side of the lookup', () => {
  const payload = (docs: unknown[]) => ({ find: async () => ({ docs }) }) as never
  it('names the department of a page that has one', async () => {
    expect(await personDepartment(payload([{ department: { id: 1, name: ' Physics ' } }]), 'a')).toEqual({ found: true, department: 'Physics', departmentKey: null })
    expect(await personDepartment(payload([{ department: { id: 1, name: 'Computer and Software Technology (DCST)', slug: ' dcst ' } }]), 'a')).toEqual({ found: true, department: 'Computer and Software Technology (DCST)', departmentKey: 'dcst' })
  })
  it('finds a page with no department, or only a department id, without a name', async () => {
    expect(await personDepartment(payload([{}]), 'a')).toEqual({ found: true, department: null, departmentKey: null })
    expect(await personDepartment(payload([{ department: 7 }]), 'a')).toEqual({ found: true, department: null, departmentKey: null })
    expect(await personDepartment(payload([{ department: { id: 1, name: '  ' } }]), 'a')).toEqual({ found: true, department: null, departmentKey: null })
  })
  it('says not found for an unknown page', async () => {
    expect(await personDepartment(payload([]), 'a')).toEqual({ found: false, department: null })
  })
})
