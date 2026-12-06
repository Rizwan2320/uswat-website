/**
 * Slice 3bp: the colours chosen for a department, programme or office page reach the page as CSS variables, and only
 * as valid hex. Nothing chosen means nothing added.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import PageColours, { coloursOf, pageColourStyle } from '../../src/site/PageColours'

const doc = (colours: unknown) => ({ pageContent: { colours } })

describe('coloursOf', () => {
  it('reads pageContent.colours', () => {
    expect(coloursOf(doc({ green: '#112233' }))).toEqual({ green: '#112233' })
  })
  it.each([null, undefined, {}, { pageContent: null }, { pageContent: {} }, { pageContent: 5 }])('gives null for %j', (d) => {
    expect(coloursOf(d)).toBeNull()
  })
})

describe('pageColourStyle', () => {
  it('is null when nothing is chosen, or when every value is blank or invalid', () => {
    expect(pageColourStyle(null)).toBeNull()
    expect(pageColourStyle({})).toBeNull()
    expect(pageColourStyle({ green: '', yellow: null, maroon: 'red', background: '#12', card: 'url(x)' })).toBeNull()
  })
  it('sets only the families that were chosen, and never anything but hex', () => {
    const s = pageColourStyle({ green: '#112233', yellow: '</style><script>' }) as Record<string, string>
    expect(s['--forest']).toBe('#112233')
    expect(s['--gold']).toBeUndefined()
    expect(JSON.stringify(s)).not.toContain('<')
  })
  it('does not break the layout: contents wrapper without a background, painted wrapper with one', () => {
    expect(pageColourStyle({ green: '#112233' })).toMatchObject({ display: 'contents' })
    const s = pageColourStyle({ background: '#eef6ff' }) as Record<string, string>
    expect(s.background).toBe('var(--ivory)')
    expect(s.display).toBeUndefined()
    expect(s['--ivory']).toBe('#eef6ff')
  })
  it('the card colour sets --card', () => {
    expect((pageColourStyle({ card: '#eef6ff' }) as Record<string, string>)['--card']).toBe('#eef6ff')
  })
})

describe('PageColours', () => {
  // The component declares children as a required prop, so the test passes it the same way.
  // eslint-disable-next-line react/no-children-prop
  const html = (d: unknown) => renderToStaticMarkup(createElement(PageColours, { doc: d, children: createElement('p', null, 'body') }))
  it('adds no wrapper when nothing is chosen', () => {
    expect(html(doc(null))).toBe('<p>body</p>')
    expect(html({})).toBe('<p>body</p>')
  })
  it('wraps the page and carries the chosen colour', () => {
    const out = html(doc({ maroon: '#7f1d1d' }))
    expect(out).toContain('<p>body</p>')
    expect(out).toContain('#7f1d1d')
    expect(out.startsWith('<div')).toBe(true)
  })
})
