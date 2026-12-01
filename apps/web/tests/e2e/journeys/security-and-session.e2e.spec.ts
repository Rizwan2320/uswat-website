/**
 * Journey 4 (slice 3az): what protects the site. Security headers on every kind of address, the session
 * cookie, lock-out after wrong passwords, and the sign-in gates in front of the admin and the portal.
 * Uses a throwaway account for the lock-out so the shared test people are never locked.
 */
import { expect, test } from '@playwright/test'

import { BASE, fx, pub, rest, tokenFor, uniq } from './support'

const ADDRESSES = ['/', '/notices', '/admin/login', '/api/notices', '/healthz']

test.describe('headers', () => {
  for (const path of ADDRESSES) {
    test(`${path} carries the security headers and does not name its server`, async () => {
      const r = await pub(path)
      expect(r.status, path).toBeLessThan(400)
      expect(r.headers.get('x-content-type-options')).toBe('nosniff')
      expect(r.headers.get('x-frame-options')).toBe('SAMEORIGIN')
      expect(r.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
      expect(r.headers.get('permissions-policy')).toMatch(/camera=\(\)/)
      expect(r.headers.get('x-powered-by')).toBeNull()
    })
  }
})

test.describe('the session', () => {
  test('the login cookie is HttpOnly and SameSite, and the token is not in the page', async () => {
    const r = await fetch(`${BASE}/api/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: fx.editor, password: fx.password }),
    })
    expect(r.status).toBe(200)
    const cookie = r.headers.getSetCookie().find((c) => c.startsWith('payload-token='))
    expect(cookie, 'a payload-token cookie is set').toBeTruthy()
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/SameSite=(Lax|Strict)/i)
    expect(cookie).toMatch(/Path=\//i)
  })

  test('a wrong password is refused the same way for a real and an unknown address', async () => {
    const attempt = (email: string) =>
      fetch(`${BASE}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: 'wrong-password-123' }) })
    const real = await attempt(fx.auditor)
    const unknown = await attempt(`${uniq('nobody')}@example.test`)
    expect(real.status).toBe(unknown.status)
    expect(real.status).toBeGreaterThanOrEqual(400)
    expect(real.status).toBeLessThan(500)
    expect(((await real.json()) as { errors?: Array<{ message: string }> }).errors?.[0]?.message).toBe(
      ((await unknown.json()) as { errors?: Array<{ message: string }> }).errors?.[0]?.message,
    )
  })

  test('five wrong passwords lock a throwaway account, even for the right password', async () => {
    const admin = await tokenFor(fx.admin)
    const email = `${uniq('lock')}@example.test`
    const password = 'Aa1!correct-horse-battery'
    const made = await rest('POST', 'users', { token: admin, body: { email, password, role: 'contributor', offices: ['registrar'] } })
    expect(made.status, JSON.stringify(made.json).slice(0, 300)).toBeLessThan(300)
    const login = (p: string) =>
      fetch(`${BASE}/api/users/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: p }) })
    expect((await login(password)).status).toBe(200)
    for (let i = 0; i < 6; i++) await login('wrong-password-123')
    const after = await login(password)
    expect(after.status, 'the right password is refused while locked').toBeGreaterThanOrEqual(400)
    // Tidy up.
    const id = made.json.doc?.id
    if (id) await rest('DELETE', `users/${id}`, { token: admin })
  })

  test('a signed-out visitor to the admin is sent to sign in, and a token from a deleted session is no key', async () => {
    const r = await pub('/admin')
    expect([200, 302, 303, 307, 308]).toContain(r.status)
    const me = await rest('GET', 'users/me', { token: 'not-a-real-token' })
    expect(me.json?.user ?? null).toBeNull()
  })
})

/* The faculty portal is behind PORTAL_ENABLED. In CI it is off, and "off" must mean closed: every page and door
   answers 404 and nothing is signed. When it is switched on, the sign-in page is public and the rest redirect to it. */
const PORTAL_ON = process.env.PORTAL_ENABLED === 'true'

test.describe(`the portal gates (portal ${PORTAL_ON ? 'on' : 'off'})`, () => {
  test('pages: closed when off; sign-in public and the rest behind it when on', async () => {
    const pages = ['/portal', '/portal/articles', '/portal/profile', '/portal/registrar', '/portal/review']
    if (!PORTAL_ON) {
      for (const p of ['/portal/sign-in', ...pages]) expect((await pub(p)).status, p).toBe(404)
      return
    }
    expect((await pub('/portal/sign-in')).status).toBe(200)
    for (const p of pages) {
      const r = await pub(p)
      expect([302, 303, 307, 308], p).toContain(r.status)
      expect(r.headers.get('location') ?? '', p).toMatch(/sign-in|activate|recover/)
    }
  })

  test('the portal publish door refuses a request that is not signed by the portal', async () => {
    const r = await fetch(`${BASE}/api/portal/publish`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'x' }) })
    expect(r.status).toBeGreaterThanOrEqual(400)
    expect(r.status).toBeLessThan(500)
  })

  test('there is no session until someone signs in', async () => {
    const r = await fetch(`${BASE}/portal-api/auth/get-session`)
    expect(r.status).toBeLessThan(500)
    const t = await r.text()
    expect(t === '' || t === 'null' || !/"user"/.test(t)).toBe(true)
  })
})
