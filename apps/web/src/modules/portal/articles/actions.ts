'use server'
/**
 * Article actions. Each one re-runs the full page guard and takes the person from the session; the request carries an article id,
 * the revision seen and the text. A decision or an unpublish is committed first, then the signed message to the site follows and can fail
 * without undoing it.
 */
import { after } from 'next/server'

import { authorService, deciderService, sendArticle, sendArticleAfter } from './wiring'
import type { DecideResult, MoveResult, RemoveResult, SaveResult } from './service'

const PATH = '/portal/articles'

export async function saveArticle(input: unknown): Promise<SaveResult> {
  return authorService(PATH).save(input)
}

export async function submitArticle(input: unknown): Promise<MoveResult> {
  return authorService(PATH).submit(input)
}

export async function withdrawArticle(id: unknown): Promise<MoveResult> {
  return authorService(PATH).withdraw(id)
}

export async function deleteArticle(id: unknown): Promise<RemoveResult> {
  return authorService(PATH).remove(id)
}

export async function unpublishArticle(id: unknown): Promise<MoveResult> {
  const r = await authorService(PATH).unpublish(id)
  if (r.ok && typeof id === 'string') after(() => sendArticleAfter(id))
  return r
}

export async function decideArticle(input: unknown): Promise<DecideResult> {
  const r = await deciderService('/portal/articles/review').decide(input)
  if (r.ok && r.decision === 'approved') after(() => sendArticleAfter(r.articleId))
  return r
}

/** "Send again": only for the author's own article; the message is rebuilt from what was approved, never from the request. */
export async function resendArticle(id: unknown): Promise<{ ok: boolean }> {
  if (!(await authorService(PATH).owns(id)) || typeof id !== 'string') return { ok: false }
  const r = await sendArticle(id)
  return { ok: r.status === 'sent' }
}
