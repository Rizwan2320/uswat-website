/**
 * Sends a person's approved profile and Public works to the public site (ADR-0029). It is safe to call often: an unchanged
 * message is not sent again unless `force` is set. A failure never undoes an approval; it is stored and shown as "waiting".
 */
import { createHash } from 'node:crypto'

import type { PublicationStore } from '../publications/types'
import { buildMessage } from './contract'
import type { BridgeStore } from './pgStore'
import { sendMessage, type BridgeConfig, type SendResult } from './sender'

export type SyncOutcome =
  | { status: 'sent' }
  | { status: 'unchanged' }
  | { status: 'off' }
  | { status: 'not-linked' }
  | { status: 'failed'; reason: Exclude<SendResult, { ok: true }>['reason'] }

export type BridgeDeps = {
  store: BridgeStore
  publications: Pick<PublicationStore, 'list'>
  config: BridgeConfig | null
  send?: typeof sendMessage
  now?: () => Date
}

const FAILURE_TEXT: Record<string, string> = { config: 'not set up', network: 'site not reachable', rejected: 'site refused it', server: 'site error' }

/**
 * `minGapMs` is for the person's button only: a forced send is skipped when the stored last send worked, carried the same
 * message and was less than that long ago. A send after an approval gives no gap and always goes.
 */
export async function syncPublicPage(deps: BridgeDeps, accountId: string, opts: { force?: boolean; minGapMs?: number } = {}): Promise<SyncOutcome> {
  if (!deps.config) return { status: 'off' }
  const now = (deps.now ?? (() => new Date()))()
  const src = await deps.store.source(accountId)
  if (!src.recordRef) return { status: 'not-linked' }
  const lists = await deps.publications.list(accountId)
  const message = buildMessage(src.recordRef, src.edit, lists.claimed, src.approvedAt ?? new Date(0), src.departure)
  if (!message) return { status: 'not-linked' }
  const hash = createHash('sha256').update(JSON.stringify(message)).digest('hex')
  const state = await deps.store.state(accountId)
  if (!opts.force && state?.lastOkAt && state.lastHash === hash) return { status: 'unchanged' }
  if (opts.force && opts.minGapMs && state?.lastOkAt && state.lastHash === hash && state.lastError === null && now.getTime() - state.lastAttemptAt.getTime() < opts.minGapMs) return { status: 'unchanged' }
  const result = await (deps.send ?? sendMessage)(deps.config, message)
  if (result.ok) {
    await deps.store.record(accountId, { ok: true, hash, at: now })
    return { status: 'sent' }
  }
  await deps.store.record(accountId, { ok: false, error: FAILURE_TEXT[result.reason] ?? 'failed', at: now })
  return { status: 'failed', reason: result.reason }
}
