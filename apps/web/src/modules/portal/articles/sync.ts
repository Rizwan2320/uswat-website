/**
 * Sends the waiting article messages to the public site (FP-27, ADR-0032). Called only after a commit, from an action, never from a
 * page render. A failure never undoes a decision: it is stored as a short reason and the article shows "waiting" with a Send again button.
 */
import { buildArticleMessage } from '../bridge/articleContract'
import { sendMessage, type BridgeConfig, type SendResult } from '../bridge/sender'
import type { ArticleStore } from './types'

export type ArticleSyncOutcome = { status: 'sent' } | { status: 'off' } | { status: 'nothing' } | { status: 'failed'; reason: Exclude<SendResult, { ok: true }>['reason'] }

const FAILURE_TEXT: Record<string, string> = { config: 'not set up', network: 'site not reachable', rejected: 'site refused it', server: 'site error' }

export async function syncArticle(
  deps: { store: ArticleStore; config: BridgeConfig | null; send?: typeof sendMessage; now?: () => number },
  articleId: string,
): Promise<ArticleSyncOutcome> {
  if (!deps.config) return { status: 'off' }
  const now = deps.now ?? Date.now
  const src = await deps.store.pendingSync(articleId)
  if (!src) return { status: 'nothing' }
  const message = buildArticleMessage(src)
  if (!message) {
    await deps.store.recordSync(articleId, { ok: false, error: 'message not valid' }, now())
    return { status: 'failed', reason: 'rejected' }
  }
  const result = await (deps.send ?? sendMessage)(deps.config, message)
  if (result.ok) {
    await deps.store.recordSync(articleId, { ok: true }, now())
    return { status: 'sent' }
  }
  await deps.store.recordSync(articleId, { ok: false, error: FAILURE_TEXT[result.reason] ?? 'failed' }, now())
  return { status: 'failed', reason: result.reason }
}
