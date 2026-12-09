import { createHash } from 'node:crypto'

import { describe, expect, it } from 'vitest'

import {
  generateRecoveryCodes,
  normaliseRecoveryCode,
  RECOVERY_CODE_COUNT,
  verifyAndConsume,
} from '@/modules/identity/recoveryCodes'

describe('recovery codes (AUTH-05)', () => {
  it('issues ten distinct codes in a readable format', async () => {
    const { codes } = await generateRecoveryCodes()
    expect(RECOVERY_CODE_COUNT).toBe(10)
    expect(codes).toHaveLength(10)
    expect(new Set(codes).size).toBe(10)
    for (const c of codes) expect(c).toMatch(/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/)
  })

  it('stores only salted hashes: no code, no reversible form', async () => {
    const { codes, records } = await generateRecoveryCodes()
    expect(records).toHaveLength(10)
    const blob = JSON.stringify(records)
    for (const c of codes) {
      expect(blob).not.toContain(c)
      expect(blob).not.toContain(c.replace('-', ''))
    }
    for (const r of records) {
      expect(r.hash).toMatch(/^scrypt1:[0-9a-f]{64}$/)
      expect(r.salt).toMatch(/^[0-9a-f]{32}$/)
      expect(r.usedAt).toBeNull()
    }
    expect(new Set(records.map((r) => r.salt)).size).toBe(10)
  })

  it('accepts a code once and marks it used', async () => {
    const { codes, records } = await generateRecoveryCodes()
    const first = await verifyAndConsume(records, codes[3]!, 100)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.records.filter((r) => r.usedAt !== null)).toHaveLength(1)
    expect(first.remaining).toBe(9)
    const again = await verifyAndConsume(first.records, codes[3]!, 200)
    expect(again.ok).toBe(false)
  })

  it('does not change the stored records when verification fails', async () => {
    const { records } = await generateRecoveryCodes()
    const before = JSON.stringify(records)
    const bad = await verifyAndConsume(records, 'AAAAA-AAAAA', 1)
    expect(bad.ok).toBe(false)
    expect(JSON.stringify(records)).toBe(before)
  })

  it('ignores case, spaces and the hyphen when reading a code', async () => {
    const { codes, records } = await generateRecoveryCodes()
    const typed = ` ${codes[0]!.toLowerCase().replace('-', ' ')} `
    expect(normaliseRecoveryCode(typed)).toBe(codes[0]!.replace('-', ''))
    expect((await verifyAndConsume(records, typed, 1)).ok).toBe(true)
  })

  it('regenerating produces a set in which no old code works', async () => {
    const a = await generateRecoveryCodes()
    const b = await generateRecoveryCodes()
    for (const c of a.codes) expect((await verifyAndConsume(b.records, c, 1)).ok).toBe(false)
    expect((await verifyAndConsume(b.records, b.codes[0]!, 1)).ok).toBe(true)
  })

  it('rejects empty, short and oversized input without throwing', async () => {
    const { records } = await generateRecoveryCodes()
    for (const bad of ['', ' ', 'ABC', 'A'.repeat(500), '\u0000\u0000']) {
      expect((await verifyAndConsume(records, bad, 1)).ok).toBe(false)
    }
  })

  it('still accepts a code stored the old way (salted SHA-256) beside new ones, and each works once', async () => {
    const { codes, records } = await generateRecoveryCodes()
    const oldCode = 'ABCDE23456'
    const salt = '00112233445566778899aabbccddeeff'
    const legacy = { salt, hash: createHash('sha256').update(`${salt}:${oldCode}`).digest('hex'), usedAt: null }
    const mixed = [legacy, ...records.slice(1)]
    const a = await verifyAndConsume(mixed, 'abcde-23456', 1)
    expect(a.ok).toBe(true)
    if (!a.ok) return
    expect(a.records[0]!.usedAt).toBe(1)
    expect((await verifyAndConsume(a.records, oldCode, 2)).ok).toBe(false)
    const b = await verifyAndConsume(mixed, codes[4]!, 3)
    expect(b.ok).toBe(true)
  })

  it('a stored hash that is neither form never matches and never throws', async () => {
    const { codes, records } = await generateRecoveryCodes()
    const broken = records.map((r, i) => (i === 0 ? { ...r, hash: 'scrypt1:zz' } : i === 1 ? { ...r, hash: '' } : r))
    expect((await verifyAndConsume(broken, codes[0]!, 1)).ok).toBe(false)
    expect((await verifyAndConsume(broken, codes[1]!, 1)).ok).toBe(false)
    expect((await verifyAndConsume(broken, codes[2]!, 1)).ok).toBe(true)
  })
})
