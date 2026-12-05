/** ADR-0037: the 10-minute passkey re-confirmation is off by default. A strong session is enough; being signed in strongly is still required. */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { decide, isFresh, stepUpEnabled, type FactorState } from '@/modules/identity/gate'

const NOW = 1_800_000_000_000
const passkey: FactorState = { passkeys: 1, totpVerified: false, recoveryCodesRemaining: 10 }
const CHANGES = [
  '/portal-api/auth/passkey/generate-register-options',
  '/portal-api/auth/passkey/verify-registration',
  '/portal-api/auth/passkey/delete-passkey',
  '/portal-api/auth/passkey/update-passkey',
  '/portal-api/auth/two-factor/enable',
  '/portal-api/auth/two-factor/disable',
  '/portal-api/auth/recovery/issue',
]

afterEach(() => { vi.unstubAllEnvs() })

describe('step-up setting', () => {
  it('is off unless PORTAL_STEP_UP is exactly on (any case, spaces ignored)', () => {
    expect(stepUpEnabled({})).toBe(false)
    expect(stepUpEnabled({ PORTAL_STEP_UP: '' })).toBe(false)
    expect(stepUpEnabled({ PORTAL_STEP_UP: 'off' })).toBe(false)
    expect(stepUpEnabled({ PORTAL_STEP_UP: 'true' })).toBe(false)
    expect(stepUpEnabled({ PORTAL_STEP_UP: ' ON ' })).toBe(true)
  })
})

describe('with step-up off (the default)', () => {
  it.each(CHANGES)('%s: allowed to a strong session whatever the age of the last passkey proof', (pathname) => {
    for (const verifiedAt of [NOW - 3 * 3600_000, null, undefined]) {
      expect(decide({ hasSession: true, sessionStrong: true, factors: passkey, pathname, verifiedAt, now: NOW })).toEqual({ allow: true })
    }
    expect(decide({ hasSession: true, sessionStrong: true, factors: passkey, pathname })).toEqual({ allow: true })
  })

  it.each(CHANGES)('%s: still refused to a password-only session and to no session', (pathname) => {
    expect(decide({ hasSession: true, sessionStrong: false, factors: passkey, pathname, verifiedAt: NOW, now: NOW }).allow).toBe(false)
    expect(decide({ hasSession: false, sessionStrong: false, factors: null, pathname }).allow).toBe(false)
  })

  it('isFresh is true for old, missing and unreadable proof times', () => {
    expect(isFresh(NOW - 3 * 3600_000, NOW)).toBe(true)
    expect(isFresh(null, NOW)).toBe(true)
    expect(isFresh(Number.NaN, NOW)).toBe(true)
  })
})

describe('with PORTAL_STEP_UP=on the old rule is back', () => {
  it('refuses a stale proof and accepts a fresh one', () => {
    vi.stubEnv('PORTAL_STEP_UP', 'on')
    const pathname = CHANGES[0]
    expect(decide({ hasSession: true, sessionStrong: true, factors: passkey, pathname, verifiedAt: NOW - 11 * 60_000, now: NOW }).allow).toBe(false)
    expect(decide({ hasSession: true, sessionStrong: true, factors: passkey, pathname, verifiedAt: NOW - 60_000, now: NOW })).toEqual({ allow: true })
    expect(isFresh(null, NOW)).toBe(false)
  })
})
