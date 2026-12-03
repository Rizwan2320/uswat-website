import { describe, expect, it } from 'vitest'

import { MARKUP_LIMITS, blocksPlainText, countWords, isSafeHref, linksIn, outline, parseInline, parseMarkup, parseMarkupDetailed, readingMinutes, validateBlocks, type Block, type Inline } from '@/modules/portal/articles/markup'

const t = (v: string): Inline => ({ t: 'text', v })

describe('markup-v1 blocks', () => {
  it('splits paragraphs on blank lines and joins soft line breaks with a space', () => {
    expect(parseMarkup('one\ntwo\n\nthree')).toEqual([{ type: 'p', c: [t('one two')] }, { type: 'p', c: [t('three')] }])
    expect(parseMarkup('one\r\n\r\ntwo')).toHaveLength(2)
    expect(parseMarkup('')).toEqual([])
    expect(parseMarkup('   \n\n  ')).toEqual([])
  })
  it('reads ## and ### headings; a single # or four #s stay text', () => {
    expect(parseMarkup('## Soil\n### Water')).toEqual([{ type: 'h2', c: [t('Soil')] }, { type: 'h3', c: [t('Water')] }])
    expect(parseMarkup('# Title')).toEqual([{ type: 'p', c: [t('# Title')] }])
    expect(parseMarkup('#### Deep')).toEqual([{ type: 'p', c: [t('#### Deep')] }])
    expect(parseMarkup('##NoSpace')).toEqual([{ type: 'p', c: [t('##NoSpace')] }])
  })
  it('reads bullet and numbered lists, and a blank line ends a list', () => {
    expect(parseMarkup('- a\n- b\n\n- c')).toEqual([{ type: 'ul', items: [[t('a')], [t('b')]] }, { type: 'ul', items: [[t('c')]] }])
    expect(parseMarkup('1. one\n2) two')).toEqual([{ type: 'ol', items: [[t('one')], [t('two')]] }])
    expect(parseMarkup('- a\n1. b')).toEqual([{ type: 'ul', items: [[t('a')]] }, { type: 'ol', items: [[t('b')]] }])
    expect(parseMarkup('* star item')).toEqual([{ type: 'ul', items: [[t('star item')]] }])
  })
  it('reads quotes, joining consecutive lines', () => {
    expect(parseMarkup('> a\n> b\n\n> c')).toEqual([{ type: 'quote', c: [t('a b')] }, { type: 'quote', c: [t('c')] }])
    expect(parseMarkup('text\n> quote')).toEqual([{ type: 'p', c: [t('text')] }, { type: 'quote', c: [t('quote')] }])
  })
  it('a plain old article is valid markup: paragraphs only', () => {
    const b = parseMarkup('First paragraph.\n\nSecond paragraph, with commas and a dash - like this.')
    expect(b.map((x) => x.type)).toEqual(['p', 'p'])
  })
  it('keeps Urdu text intact', () => {
    expect(parseMarkup('## وادی سوات\n\nمٹی اور **پانی**')).toEqual([
      { type: 'h2', c: [t('وادی سوات')] },
      { type: 'p', c: [t('مٹی اور '), { t: 'strong', c: [t('پانی')] }] },
    ])
  })
  it('caps the number of blocks and says it was cut', () => {
    const many = Array.from({ length: MARKUP_LIMITS.blocks + 5 }, (_, i) => `p${i}`).join('\n\n')
    const r = parseMarkupDetailed(many)
    expect(r.blocks).toHaveLength(MARKUP_LIMITS.blocks)
    expect(r.truncated).toBe(true)
    expect(parseMarkupDetailed('a\n\nb').truncated).toBe(false)
  })
})

describe('markup-v1 inline', () => {
  it('reads bold, italic and underscore italic', () => {
    expect(parseInline('a **b** c')).toEqual([t('a '), { t: 'strong', c: [t('b')] }, t(' c')])
    expect(parseInline('a *b* c')).toEqual([t('a '), { t: 'em', c: [t('b')] }, t(' c')])
    expect(parseInline('a _b_ c')).toEqual([t('a '), { t: 'em', c: [t('b')] }, t(' c')])
  })
  it('nests italic inside bold and bold inside italic, one level only', () => {
    expect(parseInline('**a *b* c**')).toEqual([{ t: 'strong', c: [t('a '), { t: 'em', c: [t('b')] }, t(' c')] }])
    expect(parseInline('*a **b** c*')).toEqual([{ t: 'em', c: [t('a '), { t: 'strong', c: [t('b')] }, t(' c')] }])
  })
  it('leaves unclosed, spaced and empty markers as literal text', () => {
    expect(parseInline('**unclosed')).toEqual([t('**unclosed')])
    expect(parseInline('* not italic *')).toEqual([t('* not italic *')])
    expect(parseInline('2 * 3 * 4')).toEqual([t('2 * 3 * 4')])
    expect(parseInline('****')).toEqual([t('****')])
  })
  it('does not turn snake_case or file_names_like_this into italics', () => {
    expect(parseInline('use snake_case_names here')).toEqual([t('use snake_case_names here')])
  })
  it('a backslash escapes a marker', () => {
    expect(parseInline('\\*not italic\\*')).toEqual([t('*not italic*')])
    expect(parseInline('a \\[b\\](https://x.example)')).toEqual([t('a [b](https://x.example)')])
  })
  it('reads links with http and https only', () => {
    expect(parseInline('see [the site](https://example.org/a?b=1) now')).toEqual([t('see '), { t: 'link', href: 'https://example.org/a?b=1', v: 'the site' }, t(' now')])
    expect(parseInline('[x](http://example.org)')).toEqual([{ t: 'link', href: 'http://example.org', v: 'x' }])
  })
  it('turns dangerous or malformed links into plain text, never into a link', () => {
    for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,hi', 'vbscript:x', 'file:///etc/passwd', '//evil.example', '/relative', 'https://user:pw@example.org', 'https://', 'ftp://example.org', 'https://exa mple.org', 'https://a.example/"onclick']) {
      const out = parseInline(`[click](${bad})`)
      expect(out.some((n) => n.t === 'link'), bad).toBe(false)
    }
    expect(parseInline('[](https://example.org)').some((n) => n.t === 'link')).toBe(false)
  })
  it('keeps raw HTML as plain text', () => {
    expect(parseInline('<script>alert(1)</script> <b>x</b>')).toEqual([t('<script>alert(1)</script> <b>x</b>')])
    expect(blocksPlainText(parseMarkup('<img src=x onerror=alert(1)>'))).toBe('<img src=x onerror=alert(1)>')
  })
  it('isSafeHref agrees', () => {
    expect(isSafeHref('https://example.org/path')).toBe(true)
    expect(isSafeHref('javascript:alert(1)')).toBe(false)
    expect(isSafeHref('https://' + 'a'.repeat(600))).toBe(false)
  })
})

describe('markup-v1 is total and fast on hostile input', () => {
  const run = (s: string) => {
    const t0 = performance.now()
    const b = parseMarkup(s)
    return { b, ms: performance.now() - t0 }
  }
  it('20,000 asterisks, underscores and brackets finish quickly and stay valid', () => {
    for (const ch of ['*', '_', '[', '](', '**a', '* ', '\\', '>', '- ', '## ']) {
      const { b, ms } = run(ch.repeat(Math.ceil(20000 / ch.length)))
      expect(ms, ch).toBeLessThan(1500)
      expect(validateBlocks(JSON.parse(JSON.stringify(b))), ch).not.toBeNull()
    }
  })
  it('deep emphasis nesting is cut at two levels', () => {
    const b = parseMarkup('*a **b *c **d** c* b** a*')
    expect(validateBlocks(b)).not.toBeNull()
  })
  it('random garbage never throws and always validates', () => {
    const chars = '*_[]()\\#>- \n.1a<>"\'`'
    let seed = 12345
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
    for (let n = 0; n < 300; n++) {
      const s = Array.from({ length: 1 + Math.floor(rnd() * 200) }, () => chars[Math.floor(rnd() * chars.length)]).join('')
      const b = parseMarkup(s)
      expect(validateBlocks(JSON.parse(JSON.stringify(b))), JSON.stringify(s)).not.toBeNull()
    }
  })
})

describe('reading the tree', () => {
  const blocks = parseMarkup('## Heading\n\nSome **bold** words and a [link](https://example.org).\n\n- one\n- two')
  it('gives plain text, counts words and reading time', () => {
    expect(blocksPlainText(blocks)).toBe('Heading\n\nSome bold words and a link.\n\none two')
    expect(countWords(blocks)).toBe(9)
    expect(countWords([])).toBe(0)
    expect(readingMinutes(0)).toBe(1)
    expect(readingMinutes(200)).toBe(1)
    expect(readingMinutes(201)).toBe(2)
    expect(readingMinutes(1000)).toBe(5)
  })
  it('counts Urdu words by spaces', () => {
    expect(countWords(parseMarkup('وادی سوات کی مٹی'))).toBe(4)
  })
  it('lists the outline and the links', () => {
    expect(outline(blocks)).toEqual([{ level: 2, text: 'Heading', index: 0 }])
    expect(linksIn(blocks)).toEqual(['https://example.org'])
  })
})

describe('validateBlocks (what a receiver runs)', () => {
  const good = parseMarkup('## H\n\nA **b** *c* [d](https://example.org)\n\n- x\n\n> q')
  it('accepts what the parser makes, after a JSON round trip', () => {
    expect(validateBlocks(JSON.parse(JSON.stringify(good)))).toEqual(good)
  })
  it('refuses unknown types, extra keys, wrong shapes and bad links', () => {
    expect(validateBlocks([{ type: 'html', c: [] }])).toBeNull()
    expect(validateBlocks([{ type: 'p', c: [t('x')], class: 'a' }])).toBeNull()
    expect(validateBlocks([{ type: 'p', c: [{ t: 'text', v: 'x', style: 'a' }] }])).toBeNull()
    expect(validateBlocks([{ type: 'p', c: [{ t: 'img', src: 'x' }] }])).toBeNull()
    expect(validateBlocks([{ type: 'p', c: [{ t: 'link', href: 'javascript:alert(1)', v: 'x' }] }])).toBeNull()
    expect(validateBlocks([{ type: 'ul', items: [] }])).toBeNull()
    expect(validateBlocks([{ type: 'ul', items: 'x' }])).toBeNull()
    expect(validateBlocks({ type: 'p' })).toBeNull()
    expect(validateBlocks('<p>x</p>')).toBeNull()
    expect(validateBlocks(null)).toBeNull()
  })
  it('refuses control characters, empty text, too deep nesting and too many blocks', () => {
    expect(validateBlocks([{ type: 'p', c: [t('a\u0000b')] }])).toBeNull()
    expect(validateBlocks([{ type: 'p', c: [t('a‮b')] }])).toBeNull()
    expect(validateBlocks([{ type: 'p', c: [t('')] }])).toBeNull()
    const deep: Inline = { t: 'strong', c: [{ t: 'em', c: [{ t: 'strong', c: [t('x')] }] }] }
    expect(validateBlocks([{ type: 'p', c: [deep] }])).toBeNull()
    const many: Block[] = Array.from({ length: MARKUP_LIMITS.blocks + 1 }, () => ({ type: 'p', c: [t('x')] }))
    expect(validateBlocks(many)).toBeNull()
    expect(validateBlocks(many.slice(1))).not.toBeNull()
  })
  it('refuses a prototype-pollution shaped object', () => {
    expect(validateBlocks(JSON.parse('[{"type":"p","c":[{"t":"text","v":"x","__proto__":{"a":1}}]}]'))).toBeNull()
  })
})
