/**
 * Applies one verified article message from the faculty portal (FP-27, ADR-0032; collection: ADR-0039).
 * The message has already passed `parseArticleMessage`, so every field is clean. What is decided here:
 *  - the author must be a published People record with the message's `subject`; otherwise nothing is written (`no-record`);
 *  - the row is found by `portalId` (the portal's own number) and replaced field by field; the same message twice changes nothing;
 *  - a slug that another article already holds is refused;
 *  - `unpublish` sets `status = unpublished` and never deletes; an article the site never received is already "not on the site".
 * Writes go through the Local API as the system, with `portalApproved`, so the audit log records them.
 */
import type { Payload } from 'payload'

import type { ArticleMessage } from '@/modules/portal/bridge/articleContract'

export type ArticleApplyResult =
  | { ok: true; action: 'publish' | 'unpublish'; slug: string; authorSlug: string; changed: boolean }
  | { ok: false; reason: 'no-record' | 'refused' }

type Row = Record<string, unknown> & { id: number | string }
/** JSON with object keys in sorted order: PostgreSQL's jsonb returns keys in its own order, so a plain stringify would call equal trees different. */
const canon = (v: unknown): string =>
  JSON.stringify(v ?? null, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1))) : x))
const same = (a: unknown, b: unknown) => canon(a) === canon(b)
const idOf = (v: unknown): string | null => (v && typeof v === 'object' ? String((v as { id?: unknown }).id ?? '') || null : v == null ? null : String(v))

/** The columns the message decides, in the shape the collection stores them. */
function wanted(msg: ArticleMessage, authorId: number | string) {
  return {
    portalId: msg.portalId,
    slug: msg.slug,
    title: msg.title,
    summary: msg.summary,
    body: msg.body,
    blocks: msg.blocks,
    topic: msg.topic,
    readingMinutes: msg.readingMinutes,
    language: msg.language,
    keywords: msg.keywords.map((keyword) => ({ keyword })),
    department: msg.department,
    author: authorId,
    approvedAt: new Date(msg.approvedAt).toISOString(),
    status: 'published' as const,
  }
}

export async function applyArticleMessage(payload: Payload, msg: ArticleMessage): Promise<ArticleApplyResult> {
  const people = await payload.find({
    collection: 'people',
    where: { and: [{ slug: { equals: msg.subject } }, { _status: { equals: 'published' } }] },
    limit: 1,
    pagination: false,
    draft: false,
    depth: 0,
    overrideAccess: true,
  })
  const person = people.docs[0] as unknown as Row | undefined
  if (!person) return { ok: false, reason: 'no-record' }
  const authorSlug = msg.subject

  const found = await payload.find({ collection: 'articles', where: { portalId: { equals: msg.portalId } }, limit: 1, pagination: false, depth: 0, overrideAccess: true })
  const existing = found.docs[0] as unknown as Row | undefined
  const write = { depth: 0, overrideAccess: true, context: { portalApproved: true } } as const

  if (msg.action === 'unpublish') {
    if (!existing || existing.status === 'unpublished') return { ok: true, action: 'unpublish', slug: msg.slug, authorSlug, changed: false }
    try {
      await payload.update({ collection: 'articles', id: existing.id, data: { status: 'unpublished' }, ...write })
    } catch {
      return { ok: false, reason: 'refused' }
    }
    return { ok: true, action: 'unpublish', slug: String(existing.slug), authorSlug, changed: true }
  }

  const data = wanted(msg, person.id)
  if (existing) {
    const unchanged =
      existing.status === 'published' &&
      (['slug', 'title', 'summary', 'body', 'topic', 'readingMinutes', 'language', 'department', 'approvedAt'] as const).every((k) =>
        k === 'approvedAt' ? new Date(String(existing[k])).getTime() === new Date(data[k]).getTime() : same(existing[k], data[k]),
      ) &&
      same(existing.blocks, data.blocks) &&
      same(((existing.keywords as { keyword?: string }[] | undefined) ?? []).map((r) => r.keyword), msg.keywords) &&
      idOf(existing.author) === String(person.id)
    if (unchanged) return { ok: true, action: 'publish', slug: msg.slug, authorSlug, changed: false }
  }

  // A slug belongs to one article. Another article holding it refuses this message (the portal fixes a slug at first approval).
  const holder = await payload.find({ collection: 'articles', where: { slug: { equals: msg.slug } }, limit: 1, pagination: false, depth: 0, overrideAccess: true })
  const other = holder.docs[0] as unknown as Row | undefined
  if (other && other.portalId !== msg.portalId) return { ok: false, reason: 'refused' }

  try {
    if (existing) await payload.update({ collection: 'articles', id: existing.id, data: data as never, ...write })
    else await payload.create({ collection: 'articles', data: data as never, ...write })
  } catch {
    return { ok: false, reason: 'refused' }
  }
  return { ok: true, action: 'publish', slug: msg.slug, authorSlug, changed: true }
}
