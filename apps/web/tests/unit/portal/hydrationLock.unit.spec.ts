import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { COPY } from '@/modules/portal/copy'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: () => {}, refresh: () => {} }) }))
vi.mock('@/modules/portal/articles/actions', () => ({ saveArticle: async () => ({ ok: true }), submitArticle: async () => ({ ok: true }) }))
vi.mock('@/modules/portal/accessReview/actions', () => ({ submitAccessReview: async () => ({ ok: true }) }))

const { default: ArticleEditor } = await import('@/modules/portal/articles/ArticleEditor')
const { default: ReviewForm } = await import('@/modules/portal/accessReview/ReviewForm')

const initial = { id: null, rev: null, title: '', summary: '', body: '', language: 'en' as const, topic: null, keywords: [] }

// FP-32: React keeps text typed into a field before hydration on screen but never hears of it, so the checklist, autosave and the send button
// would work from the old text. What a person sees first is the HTML the server sends, so that is what must be shut.
describe('forms are shut in the server HTML until the page is ready', () => {
  const html = renderToString(createElement(ArticleEditor, { initial, locked: false, publishedNote: false }))
  it('shuts every editor field and both buttons, and says why', () => {
    expect(html).toMatch(/<fieldset class="portal-article-fields" disabled=""/)
    expect(html).toMatch(/data-testid="save-draft"[^>]*disabled=""|disabled=""[^>]*data-testid="save-draft"/)
    expect(html).toMatch(/data-testid="submit-article"[^>]*disabled=""|disabled=""[^>]*data-testid="submit-article"/)
    expect(html).toContain('data-testid="editor-loading"')
    expect(html).toContain(COPY.articles.loading)
    expect(html).toContain('aria-busy="true"')
  })
  it('does not carry the ready marker the walks wait for', () => {
    expect(html).not.toContain('data-ready="true"')
  })
  it('tells a person without scripts what is wrong', () => {
    expect(html).toContain('<noscript>')
    expect(html).toContain(COPY.articles.noScript)
  })
  it('shows no loading note on a locked article (it is shut for another reason)', () => {
    const locked = renderToString(createElement(ArticleEditor, { initial, locked: true, publishedNote: false }))
    expect(locked).not.toContain('editor-loading')
    expect(locked).toContain('data-testid="locked-note"')
  })
  it('shuts the access review answers and the send button too', () => {
    const people = [{ id: 'p1', name: 'Sample Person', state: 'Active', roles: 'Author', delegations: 'None', passkeys: 1, lastSignIn: 'today' }]
    const r = renderToString(createElement(ReviewForm, { people, fresh: true }))
    expect(r).toMatch(/<fieldset class="review-answer" disabled=""/)
    expect(r).not.toContain('data-ready="true"')
    expect(r).toMatch(/data-testid="submit-review"[^>]*disabled=""|disabled=""[^>]*data-testid="submit-review"/)
  })
})
