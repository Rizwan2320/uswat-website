import { describe, expect, it } from 'vitest'

import { insertLink, toggleLines, wrap } from '@/modules/portal/articles/markupEdit'
import { parseMarkup } from '@/modules/portal/articles/markup'

const sel = (e: { text: string; start: number; end: number }) => e.text.slice(e.start, e.end)

describe('toolbar: bold and italic', () => {
  it('wraps a selection and keeps it selected', () => {
    const e = wrap('say hello now', 4, 9, '**')
    expect(e.text).toBe('say **hello** now')
    expect(sel(e)).toBe('hello')
  })
  it('unwraps when the markers are just outside the selection, and when they are inside it', () => {
    const outside = wrap('say **hello** now', 6, 11, '**')
    expect(outside.text).toBe('say hello now')
    expect(sel(outside)).toBe('hello')
    const inside = wrap('say **hello** now', 4, 13, '**')
    expect(inside.text).toBe('say hello now')
    expect(sel(inside)).toBe('hello')
  })
  it('puts the caret between a new pair when nothing is selected', () => {
    const e = wrap('ab', 1, 1, '*')
    expect(e.text).toBe('a**b')
    expect(e.start).toBe(2)
    expect(e.end).toBe(2)
    const b = wrap('', 0, 0, '**')
    expect(b.text).toBe('****')
    expect(b.start).toBe(2)
  })
  it('keeps spaces outside the markers so the parser reads them', () => {
    const e = wrap('a  hello  b', 1, 10, '*')
    expect(e.text).toBe('a  *hello*  b')
    expect(parseMarkup(e.text)[0]).toMatchObject({ type: 'p' })
    const blocks = parseMarkup(e.text)
    expect(JSON.stringify(blocks)).toContain('"em"')
  })
  it('does not unwrap italic out of bold by mistake', () => {
    const e = wrap('**bold**', 2, 6, '*')
    expect(e.text).toBe('***bold***')
  })
  it('works on Urdu text', () => {
    const e = wrap('وادی سوات', 0, 4, '**')
    expect(e.text).toBe('**وادی** سوات')
    expect(JSON.stringify(parseMarkup(e.text))).toContain('"strong"')
  })
  it('round trip: wrapping twice is the same as not wrapping', () => {
    const once = wrap('some words', 5, 10, '*')
    const twice = wrap(once.text, once.start, once.end, '*')
    expect(twice.text).toBe('some words')
  })
})

describe('toolbar: headings, lists and quotes', () => {
  it('adds and removes a heading on the caret line, moving the caret with it', () => {
    const add = toggleLines('Title here', 3, 3, 'h2')
    expect(add.text).toBe('## Title here')
    expect(add.start).toBe(6)
    const remove = toggleLines(add.text, add.start, add.end, 'h2')
    expect(remove.text).toBe('Title here')
    expect(remove.start).toBe(3)
  })
  it('switches a heading level and replaces another kind of line', () => {
    expect(toggleLines('## A', 0, 0, 'h3').text).toBe('### A')
    expect(toggleLines('- A', 0, 3, 'quote').text).toBe('> A')
    expect(toggleLines('> A', 0, 3, 'ol').text).toBe('1. A')
  })
  it('makes a list out of several selected lines and numbers them', () => {
    const ul = toggleLines('one\ntwo\nthree', 0, 13, 'ul')
    expect(ul.text).toBe('- one\n- two\n- three')
    const ol = toggleLines('one\ntwo\nthree', 0, 13, 'ol')
    expect(ol.text).toBe('1. one\n2. two\n3. three')
    expect(toggleLines(ul.text, ul.start, ul.end, 'ul').text).toBe('one\ntwo\nthree')
  })
  it('leaves other lines alone and skips blank lines in the selection', () => {
    const e = toggleLines('before\n\nitem a\nitem b\nafter', 8, 20, 'ul')
    expect(e.text).toBe('before\n\n- item a\n- item b\nafter')
    expect(toggleLines('a\n\nb', 0, 4, 'quote').text).toBe('> a\n\n> b')
  })
  it('works on an empty line', () => {
    const e = toggleLines('', 0, 0, 'h2')
    expect(e.text).toBe('## ')
    expect(e.start).toBe(3)
  })
  it('the result is read as the block it names', () => {
    expect(parseMarkup(toggleLines('Heading', 0, 0, 'h2').text)[0]).toMatchObject({ type: 'h2' })
    expect(parseMarkup(toggleLines('a\nb', 0, 3, 'ol').text)[0]).toMatchObject({ type: 'ol' })
    expect(parseMarkup(toggleLines('a quote', 0, 0, 'quote').text)[0]).toMatchObject({ type: 'quote' })
  })
})

describe('toolbar: links', () => {
  it('uses the selection as the label', () => {
    const e = insertLink('read the report today', 9, 15, 'https://example.org/r')
    expect(e.text).toBe('read the [report](https://example.org/r) today')
    expect(sel(e)).toBe('report')
    expect(JSON.stringify(parseMarkup(e.text))).toContain('"link"')
  })
  it('uses the address as the label when nothing is selected, and drops brackets from a label', () => {
    expect(insertLink('', 0, 0, 'https://example.org').text).toBe('[https://example.org](https://example.org)')
    expect(insertLink('a [b] c', 0, 7, 'https://example.org').text).toBe('[a  b  c](https://example.org)')
  })
})
