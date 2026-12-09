/**
 * Recovery codes (Addendum C AUTH-05): ten single-use codes, stored hashed, and
 * regenerating invalidates the old set.
 *
 * Why our own and not the library's: the library keeps backup codes encrypted (reversible,
 * spike S-2 finding F). Nothing can be decrypted from our table. No custom cryptography: random bytes and a standard hash.
 *
 * Storage (ASVS 5.0 6.5.2, FP-37): a code has 50 random bits, below the 112 bits at which a plain hash is allowed, so new
 * codes are stored with scrypt (N 16384, r 8, p 1) and a per-code salt, written as `scrypt1:<hex>`. Codes issued before
 * that were a bare salted SHA-256 (64 hex characters); they are still accepted until the person next regenerates their set.
 * The check is async, so ten scrypt runs go to the thread pool instead of blocking the server.
 */
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'

export const RECOVERY_CODE_COUNT = 10
// 32 characters (no I or O, no 0 or 1): 5 bits each, and 32 divides 256 so the byte mask is unbiased.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 10

export type RecoveryRecord = { salt: string; hash: string; usedAt: number | null }

const SCRYPT_PREFIX = 'scrypt1:'
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const

function legacyHash(salt: string, normalised: string): string {
  return createHash('sha256').update(`${salt}:${normalised}`).digest('hex')
}

function scryptHash(salt: string, normalised: string): Promise<string> {
  return new Promise((resolve, reject) =>
    scrypt(normalised, salt, 32, SCRYPT_OPTIONS, (err, key) => (err ? reject(err) : resolve(SCRYPT_PREFIX + key.toString('hex')))),
  )
}

/** The hash this record's own scheme would give for the typed code. */
function hashFor(record: { salt: string; hash: string }, normalised: string): Promise<string> {
  return record.hash.startsWith(SCRYPT_PREFIX) ? scryptHash(record.salt, normalised) : Promise.resolve(legacyHash(record.salt, normalised))
}

function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export function normaliseRecoveryCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase()
}

export async function generateRecoveryCodes(): Promise<{ codes: string[]; records: RecoveryRecord[] }> {
  const codes: string[] = []
  const records: RecoveryRecord[] = []
  const seen = new Set<string>()
  while (codes.length < RECOVERY_CODE_COUNT) {
    const bytes = randomBytes(CODE_LENGTH)
    let raw = ''
    for (const b of bytes) raw += ALPHABET[b & 31]
    if (seen.has(raw)) continue
    seen.add(raw)
    const salt = randomBytes(16).toString('hex')
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5)}`)
    records.push({ salt, hash: await scryptHash(salt, raw), usedAt: null })
  }
  return { codes, records }
}

/** Index of the unused record matching the input, or -1. Checks every record, so timing does not show which one matched. */
export async function matchRecoveryCode(records: RecoveryRecord[], input: string): Promise<number> {
  const code = normaliseRecoveryCode(input)
  if (code.length !== CODE_LENGTH) return -1
  const hashes = await Promise.all(records.map((r) => hashFor(r, code)))
  let matched = -1
  records.forEach((r, i) => {
    if (sameHash(hashes[i]!, r.hash) && r.usedAt === null && matched === -1) matched = i
  })
  return matched
}

export type ConsumeResult =
  | { ok: true; records: RecoveryRecord[]; remaining: number }
  | { ok: false }

/** Returns new records on success and never mutates the input. */
export async function verifyAndConsume(records: RecoveryRecord[], input: string, now: number): Promise<ConsumeResult> {
  const matched = await matchRecoveryCode(records, input)
  if (matched === -1) return { ok: false }
  const next = records.map((r, i) => (i === matched ? { ...r, usedAt: now } : r))
  return { ok: true, records: next, remaining: next.filter((r) => r.usedAt === null).length }
}
