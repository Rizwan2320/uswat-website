import { describe, expect, it } from 'vitest'

import { dateLabel, quarterEnd, quarterLabel, quarterOf } from '@/modules/portal/accessReview/quarter'
import { checkAnswers } from '@/modules/portal/accessReview/rules'
import { createAccessReviewService } from '@/modules/portal/accessReview/service'
import type { AccessReviewStore, Answer, ReviewPerson } from '@/modules/portal/accessReview/types'

// Pakistan time is UTC+5 all year. An instant is built from its Pakistan wall-clock time so the tests say what they mean.
const pkt = (y: number, m: number, d: number, h = 0, min = 0, s = 0, ms = 0) => Date.UTC(y, m - 1, d, h, min, s, ms) - 5 * 3600_000

describe('quarterOf (Pakistan time)', () => {
  it('puts the last minutes of the year in Q4 and the first minutes of the next year in Q1, whatever the UTC date', () => {
    expect(quarterOf(pkt(2026, 12, 31, 23, 30))).toBe('2026-Q4')
    expect(new Date(pkt(2026, 12, 31, 23, 30)).toISOString()).toBe('2026-12-31T18:30:00.000Z')
    expect(quarterOf(pkt(2027, 1, 1, 0, 30))).toBe('2027-Q1')
    expect(new Date(pkt(2027, 1, 1, 0, 30)).toISOString()).toBe('2026-12-31T19:30:00.000Z') // still 31 December in UTC
  })
  it('changes at midnight Pakistan time on the first day of April, July and October', () => {
    expect(quarterOf(pkt(2026, 3, 31, 23, 59, 59, 999))).toBe('2026-Q1')
    expect(quarterOf(pkt(2026, 4, 1))).toBe('2026-Q2')
    expect(quarterOf(pkt(2026, 6, 30, 23, 59, 59, 999))).toBe('2026-Q2')
    expect(quarterOf(pkt(2026, 7, 1))).toBe('2026-Q3')
    expect(quarterOf(pkt(2026, 9, 30, 23, 59, 59, 999))).toBe('2026-Q3')
    expect(quarterOf(pkt(2026, 10, 1))).toBe('2026-Q4')
  })
  it('gives every month its quarter', () => {
    const want = [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4]
    want.forEach((q, i) => expect(quarterOf(pkt(2026, i + 1, 15, 12))).toBe(`2026-Q${q}`))
  })
})

describe('quarterEnd and labels', () => {
  it('is the last millisecond of the quarter in Pakistan time', () => {
    for (const q of ['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4', '2027-Q1']) {
      const end = quarterEnd(q)!
      expect(quarterOf(end)).toBe(q)
      expect(quarterOf(end + 1)).not.toBe(q)
    }
    expect(quarterEnd('2026-Q4')).toBe(pkt(2026, 12, 31, 23, 59, 59, 999))
  })
  it('refuses anything that is not a quarter', () => {
    for (const bad of ['2026-Q5', '26-Q1', '2026Q1', '', '2026-q1']) expect(quarterEnd(bad)).toBeNull()
  })
  it('writes labels and dates for people', () => {
    expect(quarterLabel('2026-Q4')).toBe('Q4 2026')
    expect(quarterLabel('nonsense')).toBe('nonsense')
    expect(dateLabel(pkt(2026, 12, 31, 23, 30))).toBe('31 December 2026')
    expect(dateLabel(pkt(2027, 1, 1, 0, 30))).toBe('1 January 2027')
  })
})

describe('checkAnswers', () => {
  const ids = ['a', 'b', 'c']
  const keep = (id: string) => ({ subjectId: id, decision: 'keep', note: null })
  it('accepts one answer per person, in any order, and trims and normalises a reason', () => {
    const r = checkAnswers([{ subjectId: 'c', decision: 'flag', note: '  Left in July.  ' }, keep('a'), keep('b')], ids)
    expect(r).toEqual({ ok: true, answers: [{ subjectId: 'c', decision: 'flag', note: 'Left in July.' }, { subjectId: 'a', decision: 'keep', note: null }, { subjectId: 'b', decision: 'keep', note: null }] })
  })
  it('accepts an empty sheet for an empty list, and nothing else for it', () => {
    expect(checkAnswers([], [])).toEqual({ ok: true, answers: [] })
    expect(checkAnswers([keep('a')], [])).toEqual({ ok: false, error: 'unknown' })
  })
  it('refuses a missing person, an unknown person, a repeated person', () => {
    expect(checkAnswers([keep('a'), keep('b')], ids)).toEqual({ ok: false, error: 'incomplete' })
    expect(checkAnswers([keep('a'), keep('b'), keep('z')], ids)).toEqual({ ok: false, error: 'unknown' })
    expect(checkAnswers([keep('a'), keep('a'), keep('b')], ids)).toEqual({ ok: false, error: 'duplicate' })
  })
  it('needs a reason of 1 to 200 characters, without control characters, for every flag', () => {
    const flag = (note: unknown) => checkAnswers([keep('a'), keep('b'), { subjectId: 'c', decision: 'flag', note }], ids)
    expect(flag(null)).toEqual({ ok: false, error: 'note' })
    expect(flag(undefined)).toEqual({ ok: false, error: 'note' })
    expect(flag('   ')).toEqual({ ok: false, error: 'note' })
    expect(flag(42)).toEqual({ ok: false, error: 'note' })
    expect(flag('x'.repeat(201))).toEqual({ ok: false, error: 'note' })
    expect(flag('bad\u0007bell')).toEqual({ ok: false, error: 'note' })
    expect(flag('bad line')).toEqual({ ok: false, error: 'note' })
    expect(flag('x'.repeat(200)).ok).toBe(true)
    expect(flag('سابق رکن، اگست میں رخصت').ok).toBe(true)
  })
  it('refuses a reason on a keep, an unknown decision, and things that are not answers', () => {
    expect(checkAnswers([{ subjectId: 'a', decision: 'keep', note: 'why' }, keep('b'), keep('c')], ids)).toEqual({ ok: false, error: 'invalid' })
    expect(checkAnswers([{ subjectId: 'a', decision: 'remove', note: null }, keep('b'), keep('c')], ids)).toEqual({ ok: false, error: 'invalid' })
    for (const bad of [null, undefined, 'a', 7, {}, [null], [1], [{ subjectId: 5, decision: 'keep' }], Array.from({ length: 501 }, (_, i) => keep(String(i)))]) {
      expect(checkAnswers(bad as unknown, ids)).toEqual({ ok: false, error: 'invalid' })
    }
  })
  it('does not let a note carry a prototype key or extra fields through', () => {
    const r = checkAnswers([{ subjectId: 'a', decision: 'keep', note: null, extra: '<script>', __proto__: { x: 1 } }, keep('b'), keep('c')], ids)
    expect(r.ok && r.answers[0]).toEqual({ subjectId: 'a', decision: 'keep', note: null })
  })
})

describe('the service checks in a safe order', () => {
  const person = (id: string): ReviewPerson => ({ id, name: id, state: 'active', head: false, reviewer: false, delegationsGiven: 0, delegationsReceived: 0, passkeys: 0, lastSignIn: null })
  function fake(done: boolean) {
    const calls: Answer[][] = []
    const store: AccessReviewStore = {
      isVerifier: async () => false,
      isDue: async () => false,
      forHead: async () => ({ department: 'Physics', sample: false, people: [person('a'), person('b')], done: done ? { at: 1, headName: 'H', people: 2, flagged: 0 } : null }),
      submit: async (_h, _q, answers) => { calls.push(answers); return 'ok' },
      doneByDepartment: async () => new Map(),
      flagged: async () => [],
    }
    return { store, calls }
  }
  const run = (store: AccessReviewStore, fresh: boolean, input: unknown) => createAccessReviewService({ store, getActor: async () => ({ id: 'h', fresh }), now: () => pkt(2026, 12, 2, 14) }).submit(input)
  const sheet = [{ subjectId: 'a', decision: 'keep', note: null }, { subjectId: 'b', decision: 'keep', note: null }]

  it('says "already" before anything else, and never reaches the store for a bad sheet or a stale proof', async () => {
    const d = fake(true)
    expect(await run(d.store, false, [])).toEqual({ ok: false, error: 'already' })
    const f = fake(false)
    expect(await run(f.store, true, [])).toEqual({ ok: false, error: 'incomplete' })
    expect(await run(f.store, false, sheet)).toEqual({ ok: false, error: 'fresh' })
    expect(d.calls).toHaveLength(0)
    expect(f.calls).toHaveLength(0)
  })
  it('sends the checked answers with the quarter of the server clock, not of the request', async () => {
    const f = fake(false)
    let quarter = ''
    f.store.submit = async (_h, q, answers) => { quarter = q; f.calls.push(answers); return 'ok' }
    expect(await run(f.store, true, sheet)).toEqual({ ok: true })
    expect(quarter).toBe('2026-Q4')
    expect(f.calls[0]).toEqual(sheet)
  })
  it('maps the store’s answers to the page’s', async () => {
    for (const [out, err] of [['changed', 'changed'], ['already', 'already'], ['forbidden', 'unavailable']] as const) {
      const f = fake(false)
      f.store.submit = async () => out
      expect(await run(f.store, true, sheet)).toEqual({ ok: false, error: err })
    }
  })
})
