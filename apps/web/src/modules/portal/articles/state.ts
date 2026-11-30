import type { ArticleRow } from './types'

export type ArticleState = 'draft' | 'changes' | 'submitted' | 'published' | 'unpublished' | 'republish'

/** One plain word for where an article stands, for the list and for tests. */
export function stateOf(a: ArticleRow): ArticleState {
  const live = a.published !== null && a.published.unpublishedAt === null
  if (a.status === 'submitted') return live ? 'republish' : 'submitted'
  if (a.reviewNote) return 'changes'
  if (a.published) return live ? 'published' : 'unpublished'
  return 'draft'
}
