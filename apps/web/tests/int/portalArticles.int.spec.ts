// @vitest-environment node
/**
 * The faculty portal's article message, received and stored (FP-27, ADR-0039; prediction ART-RECV-a).
 * Real Payload on a local PostgreSQL: the receiver function, then the signed route. Needs a migrated database.
 */
import type { Payload } from 'payload'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const { revalidatePath, revalidateTag } = vi.hoisted(() => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath, revalidateTag, unstable_cache: (fn: unknown) => fn }))

import { POST } from '../../src/app/(site)/api/portal/publish/route'
import type { ArticleMessage } from '../../src/modules/portal/bridge/articleContract'
import { signRequest } from '../../src/modules/portal/bridge/signing'
import { parseMarkup } from '../../src/modules/portal/articles/markup'
import { applyArticleMessage } from '../../src/modules/articleReceiver/applyArticle'
import { ROLES } from '../../src/governance/roles'
import { as, getTestPayload, makeUser, refusal, uniq } from '../helpers/governance'

let payload: Payload
const SECRET = 'article-test-secret-0123456789-abcdefghij'
const authorSlug = uniq('art-author')
const draftSlug = uniq('art-draft')
const BODY = '## First\n\nA paragraph with **bold** and a [link](https://example.org/x).\n\n- one\n- two'

async function makePerson(slug: string, live: boolean) {
  const admin = await makeUser(payload, 'platformAdmin', ['Registrar'])
  const closer = await makeUser(payload, 'platformAdmin', ['Registrar'])
  const rec = (await payload.create({
    collection: 'people', draft: true,
    data: { name: 'Article Author', slug, designation: 'Lecturer', governance: { ownerOffice: 'Registrar', source: `https://${slug}.invalid/x` } } as never,
    ...as(admin),
  })) as unknown as { id: number }
  if (!live) return
  const step = (d: Record<string, unknown>, who = admin) => payload.update({ collection: 'people', id: rec.id, draft: true, data: d as never, ...as(who) })
  await step({ governance: { status: 'in_review' } })
  await step({ governance: { status: 'approved', verificationStatus: 'verified', reviewDueAt: '2027-12-31T00:00:00.000Z' } }, closer)
  await payload.update({ collection: 'people', id: rec.id, data: { _status: 'published' } as never, ...as(closer) })
}

const msg = (o: Partial<ArticleMessage> = {}): ArticleMessage => ({
  kind: 'article', action: 'publish', portalId: crypto.randomUUID(), slug: uniq('an-article').toLowerCase(), subject: authorSlug,
  title: 'On green solvents', summary: 'A short summary of the article.', body: BODY, blocks: parseMarkup(BODY), language: 'en', topic: 'research',
  readingMinutes: 2, keywords: ['solvents', 'catalysis'], department: 'DCST', approvedAt: '2026-12-05T08:00:00.000Z', ...o,
})

const rows = async (portalId: string) => (await payload.find({ collection: 'articles', where: { portalId: { equals: portalId } }, limit: 5, depth: 0, overrideAccess: true })).docs as unknown as Record<string, any>[]
const publicRows = async (slug: string) => (await payload.find({ collection: 'articles', where: { slug: { equals: slug } }, limit: 5, depth: 0, overrideAccess: false })).docs

beforeAll(async () => {
  payload = await getTestPayload()
  await makePerson(authorSlug, true)
  await makePerson(draftSlug, false)
})
beforeEach(() => {
  revalidatePath.mockClear()
  revalidateTag.mockClear()
})

describe('applyArticleMessage', () => {
  it('stores a published article for a published author, with the checked blocks and keywords', async () => {
    const m = msg()
    expect(await applyArticleMessage(payload, m)).toEqual({ ok: true, action: 'publish', slug: m.slug, authorSlug, changed: true })
    const [row] = await rows(m.portalId)
    expect(row).toMatchObject({ slug: m.slug, title: m.title, status: 'published', topic: 'research', language: 'en', readingMinutes: 2, department: 'DCST', body: BODY })
    expect(row.blocks).toEqual(m.blocks)
    expect(row.keywords.map((k: any) => k.keyword)).toEqual(['solvents', 'catalysis'])
    expect(new Date(row.approvedAt).toISOString()).toBe(m.approvedAt)
    expect(row.author).toBeTruthy()
    expect(await publicRows(m.slug)).toHaveLength(1)
  })

  it('writes an audit entry for the create', async () => {
    const m = msg()
    await applyArticleMessage(payload, m)
    const [row] = await rows(m.portalId)
    const log = await payload.find({ collection: 'audit-logs', where: { and: [{ collection: { equals: 'articles' } }, { recordId: { equals: String(row.id) } }] }, limit: 5, overrideAccess: true })
    expect(log.totalDocs).toBeGreaterThan(0)
  })

  it('the same message twice changes nothing; a changed title is an update, not a second row', async () => {
    const m = msg()
    await applyArticleMessage(payload, m)
    const before = (await rows(m.portalId))[0]
    expect(await applyArticleMessage(payload, m)).toMatchObject({ ok: true, changed: false })
    const same = (await rows(m.portalId))[0]
    expect(same.updatedAt).toBe(before.updatedAt)
    expect(await applyArticleMessage(payload, { ...m, title: 'A better title' })).toMatchObject({ ok: true, changed: true })
    const after = await rows(m.portalId)
    expect(after).toHaveLength(1)
    expect(after[0].title).toBe('A better title')
  })

  it('unpublish keeps the row, hides it from the public, and a later publish brings it back', async () => {
    const m = msg()
    await applyArticleMessage(payload, m)
    expect(await applyArticleMessage(payload, { ...m, action: 'unpublish' })).toMatchObject({ ok: true, action: 'unpublish', changed: true })
    expect((await rows(m.portalId))[0].status).toBe('unpublished')
    expect(await publicRows(m.slug)).toHaveLength(0)
    expect(await applyArticleMessage(payload, { ...m, action: 'unpublish' })).toMatchObject({ ok: true, changed: false })
    expect(await applyArticleMessage(payload, m)).toMatchObject({ ok: true, changed: true })
    expect((await rows(m.portalId))[0].status).toBe('published')
    expect(await publicRows(m.slug)).toHaveLength(1)
  })

  it('unpublish of an article the site never received is a quiet no-op and creates nothing', async () => {
    const m = msg({ action: 'unpublish' })
    expect(await applyArticleMessage(payload, m)).toMatchObject({ ok: true, changed: false })
    expect(await rows(m.portalId)).toHaveLength(0)
  })

  it('refuses an author with no People record, and one whose record is only a draft; nothing is created', async () => {
    const a = msg({ subject: 'nobody-by-that-name' })
    expect(await applyArticleMessage(payload, a)).toEqual({ ok: false, reason: 'no-record' })
    const b = msg({ subject: draftSlug })
    expect(await applyArticleMessage(payload, b)).toEqual({ ok: false, reason: 'no-record' })
    expect(await rows(a.portalId)).toHaveLength(0)
    expect(await rows(b.portalId)).toHaveLength(0)
  })

  it('refuses a slug that another article already holds', async () => {
    const first = msg()
    await applyArticleMessage(payload, first)
    const clash = msg({ slug: first.slug })
    expect(await applyArticleMessage(payload, clash)).toEqual({ ok: false, reason: 'refused' })
    expect(await rows(clash.portalId)).toHaveLength(0)
  })

  it.each([...ROLES, 'anonymous'] as const)('nobody can create or delete an article, and nobody can change its text, through access rules (%s)', async (who) => {
    const m = msg()
    await applyArticleMessage(payload, m)
    const [row] = await rows(m.portalId)
    const actor = who === 'anonymous' ? {} : as(await makeUser(payload, who, ['Registrar']))
    const call = (fn: () => Promise<unknown>) => refusal(fn)
    const base = { overrideAccess: false as const, ...actor }
    expect(await call(() => payload.create({ collection: 'articles', data: { ...msg(), author: row.author, keywords: [], status: 'published' } as never, ...base }))).not.toBeNull()
    expect(await call(() => payload.delete({ collection: 'articles', id: row.id, ...base }))).not.toBeNull()
    // The text is the faculty portal's. Even an admin's attempt to edit it changes nothing (the field is locked, or the whole update is refused).
    await call(() => payload.update({ collection: 'articles', id: row.id, data: { title: 'Edited', status: 'unpublished' } as never, ...base }))
    const [after] = await rows(m.portalId)
    expect(after.title).toBe(m.title)
    expect(after.status).toBe('published')
  })

  describe('the hide switch', () => {
    const hide = (id: unknown, who: Record<string, unknown>, hidden: boolean, note?: string) =>
      payload.update({ collection: 'articles', id: id as never, data: { hiddenOnSite: hidden, hiddenNote: note } as never, overrideAccess: false, ...who })

    it.each(['platformAdmin', 'siteManager'] as const)('%s can hide and show an article, with a reason, and the text stays', async (who) => {
      const m = msg()
      await applyArticleMessage(payload, m)
      const [row] = await rows(m.portalId)
      const actor = as(await makeUser(payload, who, ['Registrar']))
      await hide(row.id, actor, true, 'Wrong department on the byline')
      const [hidden] = await rows(m.portalId)
      expect(hidden.hiddenOnSite).toBe(true)
      expect(hidden.hiddenNote).toBe('Wrong department on the byline')
      expect(hidden.title).toBe(m.title)
      expect(hidden.status).toBe('published')
      await hide(row.id, actor, false)
      expect((await rows(m.portalId))[0].hiddenOnSite).toBe(false)
    })

    it('hiding needs a reason', async () => {
      const m = msg()
      await applyArticleMessage(payload, m)
      const [row] = await rows(m.portalId)
      const actor = as(await makeUser(payload, 'platformAdmin', ['Registrar']))
      expect(await refusal(() => hide(row.id, actor, true))).not.toBeNull()
      expect((await rows(m.portalId))[0].hiddenOnSite).toBeFalsy()
    })

    it.each(['approver', 'editor', 'contributor', 'auditor', 'anonymous'] as const)('%s cannot hide an article', async (who) => {
      const m = msg()
      await applyArticleMessage(payload, m)
      const [row] = await rows(m.portalId)
      const actor = who === 'anonymous' ? {} : as(await makeUser(payload, who, ['Registrar']))
      expect(await refusal(() => hide(row.id, actor, true, 'Not mine to hide'))).not.toBeNull()
      expect((await rows(m.portalId))[0].hiddenOnSite).toBeFalsy()
    })

    it('a hidden article is out of the public list, the public read and the search, and a portal re-send does not show it again', async () => {
      const m = msg()
      await applyArticleMessage(payload, m)
      const [row] = await rows(m.portalId)
      const publicFind = async () => (await payload.find({ collection: 'articles', where: { portalId: { equals: m.portalId } }, overrideAccess: false, limit: 5, depth: 0 })).docs.length
      expect(await publicFind()).toBe(1)
      await hide(row.id, as(await makeUser(payload, 'siteManager', ['Registrar'])), true, 'Under review')
      expect(await publicFind()).toBe(0)
      await applyArticleMessage(payload, { ...m, summary: 'A newer summary of the same article.' })
      const [again] = await rows(m.portalId)
      expect(again.hiddenOnSite).toBe(true)
      expect(await publicFind()).toBe(0)
    })
  })
})

describe('POST /api/portal/publish with an article', () => {
  const post = (body: unknown, headers?: Record<string, string>, secret = SECRET) => {
    const text = typeof body === 'string' ? body : JSON.stringify(body)
    return POST(new Request('http://localhost/api/portal/publish', { method: 'POST', body: text, headers: { 'content-type': 'application/json', ...(headers ?? signRequest(secret, text)) } }))
  }
  beforeAll(() => {
    process.env.PORTAL_BRIDGE_SECRET = SECRET
  })

  it('a signed publish answers ok, stores the article and refreshes the list, the article and the author page', async () => {
    const m = msg()
    const res = await post(m)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, changed: true })
    expect(await rows(m.portalId)).toHaveLength(1)
    expect(revalidateTag).toHaveBeenCalledWith('list:articles', 'max')
    expect(revalidatePath.mock.calls.map((c) => c[0])).toEqual(['/articles', `/articles/${m.slug}`, `/people/${authorSlug}`])
  })

  it('the same signed message again answers ok with changed false and refreshes nothing', async () => {
    const m = msg()
    await post(m)
    revalidatePath.mockClear()
    const res = await post(m)
    expect(await res.json()).toEqual({ ok: true, changed: false })
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('a signed unpublish takes it down', async () => {
    const m = msg()
    await post(m)
    const res = await post({ ...m, action: 'unpublish' })
    expect(res.status).toBe(200)
    expect((await rows(m.portalId))[0].status).toBe('unpublished')
  })

  it('every failure is the same empty 404 and writes nothing', async () => {
    const m = msg()
    const text = JSON.stringify(m)
    const cases: [string, Response][] = [
      ['bad signature', await post(m, { ...signRequest(SECRET, text), 'x-uswat-signature': '0'.repeat(64) })],
      ['signed with another secret', await post(m, undefined, 'another-secret-0123456789-abcdefghijklmnop')],
      ['old timestamp', await post(m, signRequest(SECRET, text, Date.now() - 10 * 60 * 1000))],
      ['no signature', await post(m, {})],
      ['unknown key', await post({ ...m, extra: 'x' })],
      ['unknown subject', await post({ ...m, subject: 'nobody-by-that-name' })],
      ['bad slug', await post({ ...m, slug: 'Has Spaces' })],
      ['not JSON', await post('not json')],
    ]
    for (const [label, res] of cases) {
      expect(res.status, label).toBe(404)
      expect(await res.text(), label).toBe('')
    }
    expect(await rows(m.portalId)).toHaveLength(0)
    expect(revalidatePath).not.toHaveBeenCalled()
  })

  it('with no secret set on the site the route answers 404 even for a correctly signed message', async () => {
    const m = msg()
    const text = JSON.stringify(m)
    const headers = signRequest(SECRET, text)
    const saved = process.env.PORTAL_BRIDGE_SECRET
    delete process.env.PORTAL_BRIDGE_SECRET
    try {
      expect((await post(m, headers)).status).toBe(404)
    } finally {
      process.env.PORTAL_BRIDGE_SECRET = saved
    }
    expect(await rows(m.portalId)).toHaveLength(0)
  })
})
