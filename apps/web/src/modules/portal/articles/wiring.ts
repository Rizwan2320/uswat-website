/** Builds the article services for pages and actions from the session. Nothing here reads a request value. */
import { readPortalConfig } from '../../identity/config'
import { getIdentityPool } from '../../identity/db'
import { readBridgeConfig } from '../bridge/sender'
import { strongReviewer, strongVerifier } from '../server'
import { createPgArticleStore } from './pgStore'
import { createAuthorService, createDeciderService } from './service'
import { syncArticle, type ArticleSyncOutcome } from './sync'

function store() {
  const config = readPortalConfig(process.env)
  if (!config.enabled) throw new Error('portal disabled')
  return createPgArticleStore(getIdentityPool(config.databaseUrl))
}

/** The author: any strong session; `fresh` is carried for taking an article off the site. */
export function authorService(path: string) {
  return createAuthorService({ store: store(), getActor: () => strongReviewer(path) })
}

/** A reviewer or the Registrar. The Registrar's passkey is checked by the service; the role is checked in the store. */
export function deciderService(path: string) {
  return createDeciderService({ store: store(), getActor: () => strongVerifier(path) })
}

/** Whether the person may decide on articles, for the home tile and the header link. */
export async function articleDeciderKind(userId: string): Promise<'reviewer' | 'registrar' | null> {
  const config = readPortalConfig(process.env)
  if (!config.enabled) return null
  return store().deciderKind(userId).catch(() => null)
}

export async function sendArticle(articleId: string): Promise<ArticleSyncOutcome> {
  const config = readPortalConfig(process.env)
  if (!config.enabled) return { status: 'off' }
  return syncArticle({ store: createPgArticleStore(getIdentityPool(config.databaseUrl)), config: readBridgeConfig(process.env) }, articleId)
}

/** After a commit: never throws and never blocks the decision. A failure is stored as "waiting". */
export async function sendArticleAfter(articleId: string): Promise<void> {
  try {
    await sendArticle(articleId)
  } catch {
    /* left for the author's Send again button */
  }
}
