import { describe, expect, it } from 'vitest'

import { assertDraftSeedTarget } from '../../../../scripts/import/writer'

const LOCAL = 'postgres://u:p@127.0.0.1:5433/uswat'
const HOST = 'ep-main-123.us-east-2.aws.neon.tech'
const HOSTED = `postgres://u:p@${HOST}/neondb?sslmode=require`
const CONFIRMED = { SEED_BUILT_PAGES: 'true', SEED_BUILT_PAGES_CONFIRM_HOST: HOST }

describe('assertDraftSeedTarget (ADR-0035)', () => {
  it('allows a database on this machine with no variables set', () => {
    expect(assertDraftSeedTarget(LOCAL, {})).toBe('local')
  })
  it('allows a hosted database with the switch and the exact host (create or dry)', () => {
    expect(assertDraftSeedTarget(HOSTED, CONFIRMED)).toBe('confirmed-hosted')
    expect(assertDraftSeedTarget(HOSTED, { ...CONFIRMED, SEED_BUILT_PAGES: 'dry' })).toBe('confirmed-hosted')
    expect(assertDraftSeedTarget(HOSTED, { ...CONFIRMED, SEED_BUILT_PAGES_CONFIRM_HOST: ` ${HOST.toUpperCase()} ` })).toBe('confirmed-hosted')
  })
  it('refuses a hosted database with no switch or a wrong one', () => {
    expect(() => assertDraftSeedTarget(HOSTED, {})).toThrow(/SEED_BUILT_PAGES is not/)
    for (const v of ['false', 'TRUE', '1', 'yes', '']) expect(() => assertDraftSeedTarget(HOSTED, { ...CONFIRMED, SEED_BUILT_PAGES: v })).toThrow(/SEED_BUILT_PAGES is not/)
  })
  it('refuses a hosted database when the host is not confirmed or is another host', () => {
    expect(() => assertDraftSeedTarget(HOSTED, { SEED_BUILT_PAGES: 'true' })).toThrow(/CONFIRM_HOST is not set/)
    expect(() => assertDraftSeedTarget(HOSTED, { ...CONFIRMED, SEED_BUILT_PAGES_CONFIRM_HOST: '  ' })).toThrow(/CONFIRM_HOST is not set/)
    expect(() => assertDraftSeedTarget(HOSTED, { ...CONFIRMED, SEED_BUILT_PAGES_CONFIRM_HOST: 'ep-other.neon.tech' })).toThrow(/not the confirmed host/)
    // the pooled host is a different host: the confirmation has to name the direct one the build uses
    expect(() => assertDraftSeedTarget(HOSTED.replace('ep-main-123', 'ep-main-123-pooler'), CONFIRMED)).toThrow(/not the confirmed host/)
  })
  it('refuses a missing or invalid address and a hosted name hiding behind localhost', () => {
    expect(() => assertDraftSeedTarget(undefined, CONFIRMED)).toThrow(/DATABASE_URL is not set/)
    expect(() => assertDraftSeedTarget('not a url', CONFIRMED)).toThrow()
    expect(() => assertDraftSeedTarget('postgres://localhost@ep-main-123.neon.tech/x', {})).toThrow()
  })
  it('leaves the other two guards as they were', async () => {
    const { assertLocalDatabase, assertSeedTarget } = await import('../../../../scripts/import/writer')
    expect(() => assertLocalDatabase(HOSTED)).toThrow(/hosted database/)
    expect(() => assertSeedTarget(HOSTED, { ...CONFIRMED, VERCEL_ENV: 'production' })).toThrow(/production build/)
  })
})
