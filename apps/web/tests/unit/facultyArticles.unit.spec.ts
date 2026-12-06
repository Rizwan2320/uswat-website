import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { describe, expect, it } from 'vitest'

import { parseMarkup } from '../../src/modules/portal/articles/markup'
import ArticleBlocks from '../../src/site/facultyArticles/ArticleBlocks'
import { articleHref, facultyHref, parseFacultyParams } from '../../src/site/facultyArticles/params'
import { toCard, toView } from '../../src/site/facultyArticles/shape'

describe('address parameters', () => {
  it('keeps good values and ignores everything else', () => {
    expect(parseFacultyParams({ page: '3', department: 'dcst', topic: 'research', author: 'mranwar', junk: 'x' })).toEqual({ page: 3, department: 'dcst', topic: 'research', author: 'mranwar' })
    expect(parseFacultyParams({})).toEqual({ page: 1 })
  })
  it('falls back for malformed values', () => {
    expect(parseFacultyParams({ page: '0', department: 'Has Spaces', topic: 'gossip', author: '../x' })).toEqual({ page: 1 })
    expect(parseFacultyParams({ page: '999999', department: ['dcst', 'x'] })).toEqual({ page: 1, department: 'dcst' })
    expect(parseFacultyParams({ page: '501' })).toEqual({ page: 1 })
  })
  it('writes the canonical address: defaults left out, fixed order', () => {
    expect(facultyHref({ page: 1 })).toBe('/articles')
    expect(facultyHref({ page: 2, author: 'a', topic: 'health', department: 'd' })).toBe('/articles?department=d&topic=health&author=a&page=2')
    expect(articleHref('a b')).toBe('/articles/a%20b')
  })
})

const person = (o: Record<string, unknown> = {}) => ({ id: 9, name: 'Dr A. Author', slug: 'a-author', department: { id: 3, name: 'Computer and Software Technology (DCST)', slug: 'dcst' }, ...o })
const row = (o: Record<string, unknown> = {}) => ({
  id: 1, slug: 'on-solvents', title: 'On solvents', summary: 'Short.', topic: 'research', language: 'en', readingMinutes: 3, approvedAt: '2026-12-05T08:00:00.000Z',
  department: 'DCST', author: person(), blocks: parseMarkup('Hello **world**'), keywords: [{ keyword: 'solvents' }], body: 'SECRET-BODY-NEVER-SHOWN', ...o,
})

describe('shaping a row for the pages', () => {
  it('takes the department from the author, not from the message text', () => {
    const c = toCard(row())!
    expect(c).toMatchObject({ authorName: 'Dr A. Author', authorSlug: 'a-author', departmentName: 'Computer and Software Technology (DCST)', departmentSlug: 'dcst', topicLabel: 'Research', sample: false })
  })
  it('falls back to the message text only when the author has no department', () => {
    const c = toCard(row({ author: person({ department: null }) }))!
    expect(c).toMatchObject({ departmentName: 'DCST', departmentSlug: null })
  })
  it('is Sample while the author record is Sample', () => {
    const c = toCard(row({ author: person({ governance: { source: 'https://sample.invalid/x' } }) }))!
    expect(c.sample).toBe(true)
  })
  it('never carries the body text', () => {
    expect(JSON.stringify(toView(row()))).not.toContain('SECRET-BODY-NEVER-SHOWN')
  })
  it('refuses a row with no title, or with a block tree that fails the allow-list', () => {
    expect(toCard(row({ title: '' }))).toBeNull()
    expect(toView(row({ blocks: [{ type: 'html', c: '<script>x</script>' }] }))).toBeNull()
    expect(toView(row({ blocks: 'not blocks' }))).toBeNull()
  })
  it('reads Urdu and keywords', () => {
    expect(toView(row({ language: 'ur' }))).toMatchObject({ language: 'ur', keywords: ['solvents'] })
  })
})

describe('ArticleBlocks', () => {
  const html = (src: string, offset = 0) => renderToStaticMarkup(createElement(ArticleBlocks, { blocks: parseMarkup(src), headingOffset: offset, className: 'prose' }))
  it('turns raw HTML in the text into plain text', () => {
    const out = html('<script>alert(1)</script> and <img src=x onerror=alert(1)>')
    expect(out).not.toContain('<script')
    expect(out).not.toContain('<img')
    expect(out).toContain('&lt;script&gt;')
  })
  it('draws links with the safe rel, and a javascript: address stays text', () => {
    expect(html('[ok](https://example.org/a)')).toContain('href="https://example.org/a" rel="noopener noreferrer nofollow ugc"')
    const bad = html('[x](javascript:alert(1))')
    expect(bad).not.toContain('<a ')
  })
  it('keeps headings, lists and quotes, and pushes headings down by the offset', () => {
    const src = '## Two\n\n### Three\n\n- a\n- b\n\n1. one\n\n> quote'
    expect(html(src)).toMatch(/<h2>Two<\/h2><h3>Three<\/h3><ul><li>a<\/li><li>b<\/li><\/ul><ol><li>one<\/li><\/ol><blockquote><p>quote<\/p><\/blockquote>/)
    expect(html(src, 1)).toContain('<h3>Two</h3><h4>Three</h4>')
  })
})

describe('the author photo on a card', () => {
  const base = { id: 1, slug: 'a-1', title: 'T', summary: 'S', approvedAt: '2026-12-01T00:00:00.000Z', language: 'en', topic: 'research' }
  const person = (extra: Record<string, unknown>) => ({ id: 9, name: 'Dr Example', slug: 'dr-example', ...extra })
  it('uses the photo of the author when its rights allow, and none when the photo is absent or blocked', () => {
    const ok = toCard({ ...base, author: person({ photo: { url: '/media/p.jpg', rightsStatus: 'owned', alt: 'Dr Example' } }) } as never)
    expect(ok?.authorPhoto).toEqual({ src: '/media/p.jpg', alt: 'Dr Example' })
    expect(toCard({ ...base, author: person({}) } as never)?.authorPhoto).toBeNull()
    expect(toCard({ ...base, author: person({ photo: { url: '/media/p.jpg', rightsStatus: 'unknown' } }) } as never)?.authorPhoto).toBeNull()
  })
})
