import { describe, expect, it } from 'vitest'

import { DIFF_LIMITS, diffBlocks, diffFields, diffText as diffTextOf, diffWords, hasChanges } from '@/modules/portal/articles/diff'
import { parseMarkup } from '@/modules/portal/articles/markup'
import { validateComments, validateDecision } from '@/modules/portal/articles/rules'

const ID = '123e4567-e89b-42d3-a456-426614174000'
const added = (s: { k: string; t: string }[]) => s.filter((x) => x.k === 'add').map((x) => x.t.trim())
const removed = (s: { k: string; t: string }[]) => s.filter((x) => x.k === 'del').map((x) => x.t.trim())

describe('diffWords', () => {
  it('shows nothing for identical text and for two empty texts', () => {
    expect(diffWords('same words', 'same words')).toEqual([{ k: 'same', t: 'same words' }])
    expect(diffWords('', '')).toEqual([])
  })
  it('shows one inserted word as exactly that word', () => {
    const s = diffWords('soil holds water', 'soil holds clean water')
    expect(added(s)).toEqual(['clean'])
    expect(removed(s)).toEqual([])
  })
  it('shows one removed word as exactly that word', () => {
    const s = diffWords('soil holds clean water', 'soil holds water')
    expect(removed(s)).toEqual(['clean'])
    expect(added(s)).toEqual([])
  })
  it('shows a replaced word as the old word removed, then the new word added', () => {
    const s = diffWords('the river is wide', 'the river is narrow')
    expect(s.map((x) => x.k)).toEqual(['same', 'del', 'add'])
    expect(removed(s)).toEqual(['wide'])
    expect(added(s)).toEqual(['narrow'])
  })
  it('joins the segments back into the two texts', () => {
    const a = 'one two three four five'
    const b = 'one 2 three five six'
    const s = diffWords(a, b)
    expect(s.filter((x) => x.k !== 'add').map((x) => x.t).join('')).toBe(a)
    expect(s.filter((x) => x.k !== 'del').map((x) => x.t).join('')).toBe(b)
  })
  it('works for Urdu text', () => {
    const s = diffWords('مٹی اور پانی', 'مٹی اور صاف پانی')
    expect(added(s)).toEqual(['صاف'])
    expect(removed(s)).toEqual([])
  })
  it('falls back to removed plus added past the word cap, quickly', () => {
    const big = (w: string) => Array.from({ length: DIFF_LIMITS.words * 2 + 10 }, () => w).join(' ')
    const t = Date.now()
    const s = diffWords(big('a'), big('b'))
    expect(Date.now() - t).toBeLessThan(300)
    expect(s.map((x) => x.k)).toEqual(['del', 'add'])
  })
})

describe('diffBlocks', () => {
  const p = (s: string) => parseMarkup(s)
  it('finds no change in identical articles', () => {
    expect(hasChanges(diffBlocks(p('One.\n\nTwo.'), p('One.\n\nTwo.')))).toBe(false)
  })
  it('shows an edited paragraph word by word and leaves the others alone', () => {
    const c = diffBlocks(p('First paragraph here.\n\nThe soil of the valley is rich in clay.\n\nLast.'), p('First paragraph here.\n\nThe soil of the valley is rich in sand.\n\nLast.'))
    expect(c.map((x) => x.k)).toEqual(['same', 'mod', 'same'])
    const m = c[1]!
    expect(m.k === 'mod' && added(m.segs)).toEqual(['sand.'])
    expect(m.k === 'mod' && removed(m.segs)).toEqual(['clay.'])
  })
  it('shows an unrelated paragraph as removed plus added, not as an edit', () => {
    const c = diffBlocks(p('Alpha beta gamma delta.'), p('Completely different sentence entirely.'))
    expect(c.map((x) => x.k).sort()).toEqual(['add', 'del'])
  })
  it('shows added and removed blocks where they are', () => {
    const c = diffBlocks(p('One.\n\nTwo.'), p('One.\n\nNew middle block here.\n\nTwo.'))
    expect(c.map((x) => x.k)).toEqual(['same', 'add', 'same'])
    expect(diffBlocks(p('One.\n\nGone block now.\n\nTwo.'), p('One.\n\nTwo.')).map((x) => x.k)).toEqual(['same', 'del', 'same'])
  })
  it('does not crash on moved blocks and shows every block of both sides', () => {
    const c = diffBlocks(p('A one.\n\nB two.\n\nC three.'), p('C three.\n\nA one.\n\nB two.'))
    expect(c.filter((x) => x.k === 'same').length).toBe(2)
    expect(hasChanges(c)).toBe(true)
  })
  it('tells a heading from a paragraph with the same words', () => {
    expect(hasChanges(diffBlocks(p('## Soil'), p('Soil')))).toBe(true)
  })
  it('shows a changed list item as an edit of the list', () => {
    const c = diffBlocks(p('- terraces\n- springs\n- wells'), p('- terraces\n- springs\n- boreholes'))
    expect(c.length).toBe(1)
    expect(c[0]!.k).toBe('mod')
  })
  it('finishes quickly at the block cap, and past it', () => {
    const many = (w: string, n: number) => parseMarkup(Array.from({ length: n }, (_, i) => `${w} paragraph number ${i}`).join('\n\n'))
    let t = Date.now()
    diffBlocks(many('alpha', DIFF_LIMITS.blocks), many('beta', DIFF_LIMITS.blocks))
    expect(Date.now() - t).toBeLessThan(500)
    t = Date.now()
    const c = diffBlocks(many('alpha', DIFF_LIMITS.blocks + 5), many('beta', DIFF_LIMITS.blocks + 5))
    expect(Date.now() - t).toBeLessThan(300)
    expect(c.every((x) => x.k === 'add' || x.k === 'del')).toBe(true)
  })
  it('keeps raw HTML as text and never makes markup', () => {
    const c = diffBlocks(p('safe text here'), p('<script>x</script> safe text here'))
    expect(JSON.stringify(c)).toContain('<script>')
    expect(c.every((x) => x.k !== 'same' || !('segs' in x))).toBe(true)
  })
})

describe('diffFields', () => {
  it('lists only the fields that differ', () => {
    const a = { title: 'A', summary: 'S', topic: 'research' }
    expect(diffFields(a, a)).toEqual([])
    expect(diffFields(a, { ...a, title: 'B', topic: null }).map((x) => x.field)).toEqual(['title', 'topic'])
  })
})

describe('review comments', () => {
  const ok = (c: unknown) => validateComments(c)
  it('accepts none, one, and ten', () => {
    expect(ok(undefined)).toEqual({ ok: true, value: [] })
    expect(ok([{ block: 0, text: 'Add a source.' }]).ok).toBe(true)
    expect(ok(Array.from({ length: 10 }, (_, i) => ({ block: i, text: 'x' }))).ok).toBe(true)
  })
  it('refuses an eleventh', () => {
    expect(ok(Array.from({ length: 11 }, (_, i) => ({ block: i, text: 'x' })))).toEqual({ ok: false, code: 'tooMany' })
  })
  it('refuses empty text, long text and control characters', () => {
    expect(ok([{ block: 0, text: '   ' }])).toEqual({ ok: false, code: 'required' })
    expect(ok([{ block: 0, text: 'x'.repeat(301) }])).toEqual({ ok: false, code: 'long' })
    expect(ok([{ block: 0, text: 'x'.repeat(300) }]).ok).toBe(true)
    expect(ok([{ block: 0, text: 'a\u0000b' }])).toEqual({ ok: false, code: 'control' })
    expect(ok([{ block: 0, text: 'a‮b' }])).toEqual({ ok: false, code: 'control' })
  })
  it('refuses a block that is not a whole number, negative, or huge, and extra keys', () => {
    for (const block of [1.5, -1, 1000, '1', null, NaN]) expect(ok([{ block, text: 'x' }]).ok).toBe(false)
    expect(ok([{ block: 0, text: 'x', author: 'me' }]).ok).toBe(false)
    expect(ok('nope').ok).toBe(false)
    expect(ok([null]).ok).toBe(false)
  })
  it('goes with a request for changes only', () => {
    const c = [{ block: 1, text: 'Check this figure.' }]
    expect(validateDecision({ articleId: ID, rev: 2, decision: 'changes-requested', note: 'See comments.', comments: c })).toMatchObject({ ok: true, value: { comments: c } })
    const a = validateDecision({ articleId: ID, rev: 2, decision: 'approved', comments: c })
    expect(a.ok).toBe(false)
    expect(validateDecision({ articleId: ID, rev: 2, decision: 'approved' })).toMatchObject({ ok: true, value: { comments: [] } })
    expect(validateDecision({ articleId: ID, rev: 2, decision: 'changes-requested', note: 'x', comments: [{ block: 0, text: '' }] }).ok).toBe(false)
  })
})

describe('diffBlocks keeps both sides whole (random texts)', () => {
  const words = ['soil', 'water', 'terrace', 'spring', 'valley', 'clay', 'sand', 'river', 'field', 'مٹی', 'پانی']
  let seed = 12345
  const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
  const para = () => Array.from({ length: 1 + rnd(12) }, () => words[rnd(words.length)]).join(' ')
  const doc = () => Array.from({ length: rnd(8) }, para).join('\n\n')
  it('removing the added parts gives the old text and removing the removed parts gives the new text, for 300 random pairs', () => {
    for (let i = 0; i < 300; i++) {
      const a = doc()
      // half the time, the second text is an edit of the first
      const b = i % 2 === 0 ? doc() : a.split('\n\n').map((p) => (rnd(3) === 0 ? p + ' ' + words[rnd(words.length)] : p)).filter(() => rnd(6) !== 0).join('\n\n')
      const A = parseMarkup(a)
      const B = parseMarkup(b)
      const c = diffBlocks(A, B)
      const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
      const text = (x: (typeof c)[number], side: 'old' | 'new') =>
        x.k === 'same' ? x.text : x.k === 'mod' ? x.segs.filter((s) => (side === 'old' ? s.k !== 'add' : s.k !== 'del')).map((s) => s.t).join('') : (x.k === 'add') === (side === 'new') ? x.text : ''
      const oldSide = c.map((x) => norm(text(x, 'old'))).filter(Boolean)
      const newSide = c.map((x) => norm(text(x, 'new'))).filter(Boolean)
      expect(oldSide, `old side of pair ${i}`).toEqual(A.map((x) => norm(diffTextOf(x))).filter(Boolean))
      expect(newSide, `new side of pair ${i}`).toEqual(B.map((x) => norm(diffTextOf(x))).filter(Boolean))
    }
  })
})
