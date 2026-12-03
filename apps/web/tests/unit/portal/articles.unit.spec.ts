import { describe, expect, it } from 'vitest'

import { buildArticleMessage, isArticleBody, parseArticleMessage } from '@/modules/portal/bridge/articleContract'
import { createAuthorService, createDeciderService } from '@/modules/portal/articles/service'
import { syncArticle } from '@/modules/portal/articles/sync'
import { parseMarkup } from '@/modules/portal/articles/markup'
import { checkComplete, cleanArticle, makeSlug, splitKeywords, validateDecision } from '@/modules/portal/articles/rules'
import { LIMITS, type ArticleRow, type ArticleStore, type SyncSource } from '@/modules/portal/articles/types'

const ID = '8c1f2a4e-5b6d-4e7f-8a9b-0c1d2e3f4a5b'
const BODY = 'Sample paragraph about soil and water. '.repeat(10).trim()
const good = { title: 'Soil and water in Swat', summary: 'A short sample summary.', body: BODY, language: 'en' as const, topic: 'research' as const, keywords: ['soil', 'water'] }

describe('article field rules', () => {
  it('accepts a finished article and trims and tidies it', () => {
    const r = cleanArticle({ ...good, title: '  Soil   and water  ', keywords: [' soil ', 'Soil', 'water'] })
    expect(r.ok && r.value.fields.title).toBe('Soil and water')
    expect(r.ok && r.value.fields.keywords).toEqual(['soil', 'water'])
    expect(r.ok && r.value.id).toBeNull()
  })
  it('lets a draft be unfinished but not sent for review', () => {
    const r = cleanArticle({ title: 'Only a title' })
    expect(r.ok).toBe(true)
    expect(checkComplete(r.ok ? r.value.fields : { title: '', summary: '', body: '', language: 'en', topic: null, keywords: [] })).toEqual({ summary: 'required', body: 'required', topic: 'required' })
  })
  it('checks the body at its limits', () => {
    expect(checkComplete({ ...good, language: 'en', body: 'x'.repeat(LIMITS.bodyMin - 1) }).body).toBe('tooShort')
    expect(checkComplete({ ...good, language: 'en', body: 'x'.repeat(LIMITS.bodyMin) }).body).toBeUndefined()
    expect(cleanArticle({ ...good, body: 'x'.repeat(LIMITS.bodyMax) }).ok).toBe(true)
    const over = cleanArticle({ ...good, body: 'x'.repeat(LIMITS.bodyMax + 1) })
    expect(!over.ok && over.errors.body).toBe('tooLong')
  })
  it('checks title, summary and keywords at their limits', () => {
    expect(cleanArticle({ ...good, title: 't'.repeat(LIMITS.title) }).ok).toBe(true)
    const t = cleanArticle({ ...good, title: 't'.repeat(LIMITS.title + 1) })
    expect(!t.ok && t.errors.title).toBe('tooLong')
    const s = cleanArticle({ ...good, summary: 's'.repeat(LIMITS.summary + 1) })
    expect(!s.ok && s.errors.summary).toBe('tooLong')
    expect(cleanArticle({ ...good, keywords: ['aa', 'bb', 'cc', 'dd', 'ee'] }).ok).toBe(true)
    const many = cleanArticle({ ...good, keywords: ['aa', 'bb', 'cc', 'dd', 'ee', 'ff'] })
    expect(!many.ok && many.errors.keywords).toBe('tooMany')
    expect(cleanArticle({ ...good, keywords: ['a'] }).ok).toBe(false)
    expect(cleanArticle({ ...good, keywords: ['https://example.invalid'] }).ok).toBe(false)
  })
  it('refuses control and bidi characters, unknown keys and an unknown language', () => {
    expect(cleanArticle({ ...good, title: 'a\u0007b' }).ok).toBe(false)
    expect(cleanArticle({ ...good, body: 'ok‮evil' }).ok).toBe(false)
    expect(cleanArticle({ ...good, summary: 'ok⁦x' }).ok).toBe(false)
    expect(cleanArticle({ ...good, authorId: 'x' }).ok).toBe(false)
    expect(cleanArticle({ ...good, status: 'submitted' }).ok).toBe(false)
    expect(cleanArticle({ ...good, language: 'fr' }).ok).toBe(false)
    expect(cleanArticle([]).ok).toBe(false)
  })
  it('keeps paragraphs in the body and needs the revision with an id', () => {
    const r = cleanArticle({ ...good, body: 'one\r\n\r\n\r\n\r\ntwo' })
    expect(r.ok && r.value.fields.body).toBe('one\n\ntwo')
    const e = cleanArticle({ ...good, id: ID })
    expect(!e.ok && e.errors.rev).toBe('required')
    expect(cleanArticle({ ...good, id: 'nope', rev: 1 }).ok).toBe(false)
    expect(cleanArticle({ ...good, id: ID, rev: 2 }).ok).toBe(true)
  })
  it('splits keywords typed on one line, with commas of either script', () => {
    expect(splitKeywords('soil, water،  rivers; ')).toEqual(['soil', 'water', 'rivers'])
  })
})

describe('article slug', () => {
  it('is ASCII, stable and ends with part of the id', () => {
    expect(makeSlug('Soil & Water: a Swat story!', ID)).toBe('soil-water-a-swat-story-8c1f2a4e')
    expect(makeSlug('Soil & Water: a Swat story!', ID)).toBe(makeSlug('Soil & Water: a Swat story!', ID))
  })
  it('handles an Urdu-only title and a very long one', () => {
    expect(makeSlug('سوات کی مٹی', ID)).toBe('article-8c1f2a4e')
    expect(makeSlug('a'.repeat(300), ID).length).toBeLessThanOrEqual(80)
    expect(makeSlug('Café déjà vu', ID)).toBe('cafe-deja-vu-8c1f2a4e')
  })
})

describe('decision rules', () => {
  it('needs a note to ask for changes and refuses unknown keys', () => {
    expect(validateDecision({ articleId: ID, rev: 2, decision: 'approved' }).ok).toBe(true)
    expect(validateDecision({ articleId: ID, rev: 2, decision: 'changes-requested', note: 'Add a source for the figure.' }).ok).toBe(true)
    expect(validateDecision({ articleId: ID, rev: 2, decision: 'maybe' }).ok).toBe(false)
    expect(validateDecision({ articleId: ID, rev: 0, decision: 'approved' }).ok).toBe(false)
    expect(validateDecision({ articleId: ID, rev: 2, decision: 'approved', reviewerId: 'x' }).ok).toBe(false)
  })
})

const src = (over: Partial<SyncSource> = {}): SyncSource => ({
  action: 'publish', portalId: ID, slug: 'soil-water-8c1f2a4e', subject: 'nadia-sample',
  fields: { title: good.title, summary: good.summary, body: BODY, language: 'en', topic: 'research', keywords: ['soil', 'water'] },
  department: 'Department of Botany', approvedAt: new Date('2026-11-30T05:00:00Z'), blocks: parseMarkup(BODY), readingMinutes: 1, ...over,
})

describe('article message', () => {
  it('round-trips through the parser', () => {
    const m = buildArticleMessage(src())!
    expect(isArticleBody(m)).toBe(true)
    expect(parseArticleMessage(JSON.parse(JSON.stringify(m)))).toEqual(m)
  })
  it('is not built for a bad slug, id or author', () => {
    expect(buildArticleMessage(src({ slug: 'Bad Slug' }))).toBeNull()
    expect(buildArticleMessage(src({ portalId: 'x' }))).toBeNull()
    expect(buildArticleMessage(src({ subject: '../x' }))).toBeNull()
  })
  it('is refused by the parser for extra keys, bad slugs, long text, control characters and bad dates', () => {
    const m = buildArticleMessage(src())!
    expect(parseArticleMessage({ ...m, extra: 1 })).toBeNull()
    expect(parseArticleMessage({ ...m, slug: '../x' })).toBeNull()
    expect(parseArticleMessage({ ...m, title: 't'.repeat(LIMITS.title + 1) })).toBeNull()
    expect(parseArticleMessage({ ...m, body: 'a'.repeat(LIMITS.bodyMax + 1) })).toBeNull()
    expect(parseArticleMessage({ ...m, body: 'a\u0000b' })).toBeNull()
    expect(parseArticleMessage({ ...m, title: 'one\ntwo' })).toBeNull()
    expect(parseArticleMessage({ ...m, approvedAt: 'not a date' })).toBeNull()
    expect(parseArticleMessage({ ...m, language: 'fr' })).toBeNull()
    expect(parseArticleMessage({ ...m, keywords: ['a'] })).toBeNull()
    expect(parseArticleMessage({ ...m, kind: 'profile' })).toBeNull()
    expect(parseArticleMessage(null)).toBeNull()
  })
  it('keeps paragraphs: a body with new lines is allowed', () => {
    const m = buildArticleMessage(src({ fields: { ...src().fields, body: 'one\n\ntwo' } }))!
    expect(parseArticleMessage(m)?.body).toBe('one\n\ntwo')
  })
})

/** A small in-memory store: enough to test what the services decide, not the SQL. */
function fakeStore(over: Partial<ArticleStore> = {}) {
  const row: ArticleRow = { id: ID, status: 'draft', rev: 3, title: good.title, summary: good.summary, body: BODY, language: 'en', topic: 'research', keywords: ['soil'], reviewNote: null, updatedAt: 0, published: null }
  const calls: string[] = []
  const store: ArticleStore = {
    eligibility: async () => ({ ok: true, department: 'Department of Botany' }),
    list: async () => [row],
    get: async (_a, id) => (id === ID ? row : null),
    history: async (_a, id) => (id === ID ? { versions: [], reviews: [] } : null),
    save: async (...a) => { calls.push('save'); return { ok: true, id: a[1] ?? ID, rev: (a[2] ?? 0) + 1 } },
    submit: async () => { calls.push('submit'); return 'ok' },
    withdraw: async () => { calls.push('withdraw'); return 'ok' },
    remove: async () => { calls.push('remove'); return 'ok' },
    unpublish: async () => { calls.push('unpublish'); return 'ok' },
    deciderKind: async () => 'reviewer',
    queue: async () => [],
    load: async () => null,
    decide: async () => { calls.push('decide'); return 'ok' },
    pendingSync: async () => src(),
    recordSync: async (_id, o) => { calls.push(o.ok ? 'sync-ok' : `sync-fail:${o.error}`) },
    waiting: async () => [],
    owns: async () => true,
    ...over,
  }
  return { store, calls, row }
}

describe('author service', () => {
  const me = { id: 'u1', fresh: true }
  it('answers session when there is no session and never touches the store', async () => {
    const f = fakeStore()
    const s = createAuthorService({ store: f.store, getActor: async () => null })
    expect(await s.save(good)).toEqual({ ok: false, error: 'session' })
    expect(await s.submit({ id: ID, rev: 3 })).toEqual({ ok: false, error: 'session' })
    expect(f.calls).toEqual([])
  })
  it('refuses a request that carries a person or an unknown key', async () => {
    const f = fakeStore()
    const s = createAuthorService({ store: f.store, getActor: async () => me })
    expect((await s.save({ ...good, authorId: 'someone-else' })).ok).toBe(false)
    expect((await s.submit({ id: ID, rev: 3, authorId: 'x' })).ok).toBe(false)
    expect(f.calls).toEqual([])
  })
  it('submits a finished draft at the revision it saw, and not an unfinished or stale one', async () => {
    const f = fakeStore()
    const s = createAuthorService({ store: f.store, getActor: async () => me })
    expect(await s.submit({ id: ID, rev: 3 })).toEqual({ ok: true })
    expect(await s.submit({ id: ID, rev: 2 })).toEqual({ ok: false, error: 'stale' })
    f.row.body = 'too short'
    const r = await s.submit({ id: ID, rev: 3 })
    expect(r.ok === false && r.error === 'invalid').toBe(true)
    f.row.status = 'submitted'
    expect(await s.submit({ id: ID, rev: 3 })).toEqual({ ok: false, error: 'locked' })
    expect(f.calls).toEqual(['submit'])
  })
  it('needs a fresh second factor to unpublish', async () => {
    const f = fakeStore()
    expect(await createAuthorService({ store: f.store, getActor: async () => ({ id: 'u1', fresh: false }) }).unpublish(ID)).toEqual({ ok: false, error: 'fresh' })
    expect(await createAuthorService({ store: f.store, getActor: async () => me }).unpublish(ID)).toEqual({ ok: true })
    expect(f.calls).toEqual(['unpublish'])
  })
  it('answers unavailable for an id that is not an article id', async () => {
    const f = fakeStore()
    const s = createAuthorService({ store: f.store, getActor: async () => me })
    expect(await s.open('../etc')).toEqual({ ok: false, error: 'unavailable' })
    expect(await s.withdraw('x')).toEqual({ ok: false, error: 'unavailable' })
    expect(await s.remove(5)).toEqual({ ok: false, error: 'unavailable' })
  })
})

describe('decider service', () => {
  const dec = { articleId: ID, rev: 3, decision: 'approved' }
  it('refuses someone who is not a decider, and a Registrar without a passkey', async () => {
    const none = fakeStore({ deciderKind: async () => null })
    expect(await createDeciderService({ store: none.store, getActor: async () => ({ id: 'x', fresh: true }) }).decide(dec)).toEqual({ ok: false, error: 'unavailable' })
    const reg = fakeStore({ deciderKind: async () => 'registrar' })
    expect(await createDeciderService({ store: reg.store, getActor: async () => ({ id: 'x', fresh: true, hasPasskey: false }) }).queue()).toEqual({ ok: false, error: 'unavailable' })
    expect(none.calls.concat(reg.calls)).toEqual([])
  })
  it('needs a fresh second factor and a valid request before the store is asked', async () => {
    const f = fakeStore()
    const stale = createDeciderService({ store: f.store, getActor: async () => ({ id: 'r', fresh: false }) })
    expect(await stale.decide(dec)).toEqual({ ok: false, error: 'fresh' })
    const ok = createDeciderService({ store: f.store, getActor: async () => ({ id: 'r', fresh: true }) })
    const bad = await ok.decide({ ...dec, reviewerId: 'x' })
    expect(bad.ok === false && bad.error === 'invalid').toBe(true)
    expect(f.calls).toEqual([])
    expect(await ok.decide(dec)).toEqual({ ok: true, decision: 'approved', articleId: ID })
  })
  it('maps the store answers without revealing more', async () => {
    const forb = createDeciderService({ store: fakeStore({ decide: async () => 'forbidden' }).store, getActor: async () => ({ id: 'r', fresh: true }) })
    expect(await forb.decide(dec)).toEqual({ ok: false, error: 'unavailable' })
    const st = createDeciderService({ store: fakeStore({ decide: async () => 'stale' }).store, getActor: async () => ({ id: 'r', fresh: true }) })
    expect(await st.decide(dec)).toEqual({ ok: false, error: 'stale' })
  })
})

describe('article sync', () => {
  const config = { siteUrl: 'https://site.invalid', secret: 'x'.repeat(40) }
  it('does nothing when the bridge is off or nothing is waiting', async () => {
    const f = fakeStore()
    expect(await syncArticle({ store: f.store, config: null }, ID)).toEqual({ status: 'off' })
    const g = fakeStore({ pendingSync: async () => null })
    expect(await syncArticle({ store: g.store, config }, ID)).toEqual({ status: 'nothing' })
    expect(f.calls.concat(g.calls)).toEqual([])
  })
  it('sends the built message and records success', async () => {
    const f = fakeStore()
    const sent: unknown[] = []
    const r = await syncArticle({ store: f.store, config, send: async (_c, m) => { sent.push(m); return { ok: true } } }, ID)
    expect(r).toEqual({ status: 'sent' })
    expect(f.calls).toEqual(['sync-ok'])
    expect((sent[0] as { kind: string; action: string }).kind).toBe('article')
  })
  it('records a short reason on failure and leaves it waiting', async () => {
    const f = fakeStore()
    const r = await syncArticle({ store: f.store, config, send: async () => ({ ok: false, reason: 'network' }) }, ID)
    expect(r).toEqual({ status: 'failed', reason: 'network' })
    expect(f.calls).toEqual(['sync-fail:site not reachable'])
  })
})

describe('topic, markup and the richer message (FP-28)', () => {
  it('accepts a topic from the list, treats empty as none, refuses another', () => {
    const ok = cleanArticle({ ...good, topic: 'teaching' })
    expect(ok.ok && ok.value.fields.topic).toBe('teaching')
    const none = cleanArticle({ ...good, topic: '' })
    expect(none.ok && none.value.fields.topic).toBeNull()
    const bad = cleanArticle({ ...good, topic: 'gossip' })
    expect(!bad.ok && bad.errors.topic).toBe('invalid')
  })
  it('needs a topic before review', () => {
    expect(checkComplete({ ...good, topic: null }).topic).toBe('required')
    expect(checkComplete({ ...good }).topic).toBeUndefined()
  })
  it('refuses a body with more blocks than the format allows', () => {
    const r = cleanArticle({ ...good, body: Array.from({ length: 1005 }, (_, i) => `p${i}`).join('\n\n') })
    expect(!r.ok && r.errors.body).toBe('tooLong')
  })
  it('the message carries the block tree, topic and reading time and the parser keeps them', () => {
    const m = buildArticleMessage(src({ blocks: parseMarkup('## H\n\nSome **bold** text.'), readingMinutes: 3 }))!
    expect(m.topic).toBe('research')
    expect(m.readingMinutes).toBe(3)
    expect(m.blocks.map((b) => b.type)).toEqual(['h2', 'p'])
    expect(parseArticleMessage(JSON.parse(JSON.stringify(m)))).toEqual(m)
  })
  it('the parser refuses a message with a bad tree, topic or reading time', () => {
    const m = buildArticleMessage(src())!
    expect(parseArticleMessage({ ...m, blocks: [{ type: 'html', c: [] }] })).toBeNull()
    expect(parseArticleMessage({ ...m, blocks: [{ type: 'p', c: [{ t: 'link', href: 'javascript:alert(1)', v: 'x' }] }] })).toBeNull()
    expect(parseArticleMessage({ ...m, blocks: '<p>x</p>' })).toBeNull()
    expect(parseArticleMessage({ ...m, topic: 'gossip' })).toBeNull()
    expect(parseArticleMessage({ ...m, readingMinutes: 0 })).toBeNull()
    expect(parseArticleMessage({ ...m, readingMinutes: 1.5 })).toBeNull()
    const { blocks: _b, ...without } = m
    expect(parseArticleMessage(without)).toBeNull()
    expect(parseArticleMessage({ ...m, topic: null })).toEqual({ ...m, topic: null })
  })
})
