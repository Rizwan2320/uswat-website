import { describe, expect, it } from 'vitest'

import { BODY_MAX, bodyFields, lexicalText, recordText } from '../../src/search/bodyText'
import { bodyKey, safeBodyWord, type BodyIndex } from '../../src/site/search/bodyIndex'
import { excerpt, foundInText, rank, type Row } from '../../src/site/search/rank'

const text = (t: string, extra: Record<string, unknown> = {}) => ({ type: 'text', text: t, ...extra })
const para = (...children: unknown[]) => ({ type: 'paragraph', children })
const rich = (...children: unknown[]) => ({ root: { type: 'root', children } })

describe('lexicalText', () => {
  it('joins paragraphs with a space and keeps a word split by bold in one piece', () => {
    expect(lexicalText(rich(para(text('Fee '), text('sched', { format: 1 }), text('ule')), para(text('Due soon'))))).toBe('Fee schedule Due soon')
  })
  it('reads lists, tables and links', () => {
    const value = rich(
      { type: 'list', children: [{ type: 'listitem', children: [text('first')] }, { type: 'listitem', children: [text('second')] }] },
      { type: 'table', children: [{ type: 'tablerow', children: [{ type: 'tablecell', children: [para(text('cellone'))] }, { type: 'tablecell', children: [para(text('celltwo'))] }] }] },
      para({ type: 'link', children: [text('read the rules')] }),
    )
    expect(lexicalText(value)).toBe('first second cellone celltwo read the rules')
  })
  it('skips blocks, uploads and relationships, which carry no running text', () => {
    const value = rich(para(text('visible')), { type: 'block', fields: { secret: 'hidden' }, children: [text('hidden block text')] }, { type: 'upload', value: { filename: 'x.pdf' } }, { type: 'relationship', value: 7 })
    expect(lexicalText(value)).toBe('visible')
  })
  it('gives an empty string for anything that is not rich text', () => {
    for (const v of [null, undefined, 'plain', 4, [], {}, { root: null }]) expect(lexicalText(v)).toBe('')
  })
})

describe('recordText', () => {
  it('reads the excerpt, content and attachment labels of news, and nothing else', () => {
    const doc = { excerpt: 'Short', content: rich(para(text('Long text'))), attachments: [{ label: 'Form A', url: 'https://x.test/a.pdf' }], governance: { ownerOffice: 'Registrar', internalNote: 'private' }, emails: [{ email: 'a@b.test' }] }
    expect(recordText('posts', doc)).toBe('Short Long text Form A')
  })
  it('reads the body of notices, events, jobs and tenders, and the venue of events only', () => {
    const doc = { excerpt: 'E', body: rich(para(text('B'))), venue: 'Main hall', legacyUrl: 'https://old.test/x' }
    expect(recordText('notices', doc)).toBe('E B')
    expect(recordText('jobs', doc)).toBe('E B')
    expect(recordText('tenders', doc)).toBe('E B')
    expect(recordText('events', doc)).toBe('E B Main hall')
  })
  it('reads the text of content and call-to-action blocks of a page and skips the other blocks', () => {
    const doc = {
      layout: [
        { blockType: 'content', columns: [{ richText: rich(para(text('left'))) }, { richText: rich(para(text('right'))) }] },
        { blockType: 'cta', richText: rich(para(text('apply now'))) },
        { blockType: 'formBlock', form: 3 },
        { blockType: 'mediaBlock', media: 4 },
      ],
    }
    expect(recordText('pages', doc)).toBe('left right apply now')
  })
  it('gives an empty string for an unknown collection and for a missing document', () => {
    expect(recordText('people', { body: rich(para(text('x'))) })).toBe('')
    expect(recordText('posts', null)).toBe('')
  })
  it('cuts one language at the limit', () => {
    expect(recordText('notices', { excerpt: 'a'.repeat(BODY_MAX + 500) }).length).toBe(BODY_MAX)
  })
})

describe('bodyFields', () => {
  it('joins the languages and folds the text the way the query is folded', () => {
    const f = bodyFields(['Fee Schedule', '', 'داخلہ كا اعلان'])
    expect(f.bodyText).toBe('Fee Schedule داخلہ كا اعلان')
    expect(f.bodyFolded).toBe('fee schedule داخلہ کا اعلان')
  })
  it('keeps a text once when a field that is not saved per language gives the same words in both', () => {
    expect(bodyFields(['The office has moved.', 'The office has moved.']).bodyText).toBe('The office has moved.')
  })
  it('is empty when no language has text', () => {
    expect(bodyFields(['', ' '])).toEqual({ bodyText: '', bodyFolded: '' })
  })
})

describe('bodyIndex helpers', () => {
  it('keys a record by collection and id, and has no key without an id', () => {
    expect(bodyKey({ type: 'notices', docId: 12 })).toBe('notices:12')
    expect(bodyKey({ type: 'people' })).toBeNull()
  })
  it('only looks inside text for words of 3 or more letters and digits, 2 or more in Arabic script', () => {
    expect(safeBodyWord('fee')).toBe(true)
    expect(safeBodyWord('داخلہ')).toBe(true)
    expect(safeBodyWord('کا')).toBe(true)
    expect(safeBodyWord('2026')).toBe(true)
    for (const w of ['fe', 'ک', '', 'a%b', 'a_b', "o'k", 'a b', '50%', '20']) expect(safeBodyWord(w)).toBe(false)
  })
})

const row = (o: Partial<Row> & { title: string }): Row => ({ id: o.title, type: 'notices', href: `/notices/${o.title}`, description: null, slug: o.title.toLowerCase().replace(/\s+/g, '-'), docId: o.title, ...o })

describe('rank with record text', () => {
  const a = row({ title: 'Admission notice' })
  const b = row({ title: 'Library hours' })
  const c = row({ title: 'Scholarship news', description: 'bursary details' })
  const index = (word: string, ...keys: string[]): BodyIndex => new Map([[word, new Set(keys)]])
  it('finds a record through its text and not the others', () => {
    const r = rank([a, b, c], 'transcript', undefined, new Date(), index('transcript', 'notices:Library hours'))
    expect(r.rows.map((x) => x.title)).toEqual(['Library hours'])
  })
  it('needs every word: one in the title and one in the text is a match, one missing is not', () => {
    const idx = index('transcript', 'notices:Library hours')
    expect(rank([a, b, c], 'library transcript', undefined, new Date(), idx).rows.map((x) => x.title)).toEqual(['Library hours'])
    expect(rank([a, b, c], 'admission transcript', undefined, new Date(), idx).rows).toEqual([])
  })
  it('ranks a text-only match below a title match of the same word', () => {
    const t = row({ title: 'Transcript request' })
    const r = rank([a, t], 'transcript', undefined, new Date(), index('transcript', 'notices:Admission notice'))
    expect(r.rows.map((x) => x.title)).toEqual(['Transcript request', 'Admission notice'])
  })
  it('does not use a text index for a row with no record id (people, offices)', () => {
    const p = row({ title: 'Dr Someone', type: 'people', docId: undefined })
    expect(rank([p], 'transcript', undefined, new Date(), index('transcript', 'people:undefined')).rows).toEqual([])
  })
  it('behaves exactly as before without an index', () => {
    expect(rank([a, b], 'transcript').rows).toEqual([])
    expect(rank([a, b], 'library').rows.map((x) => x.title)).toEqual(['Library hours'])
  })
})

describe('foundInText', () => {
  it('is false when every word is in the title, summary or address and true when one is not', () => {
    const r = row({ title: 'Admission notice', description: 'fee details' })
    expect(foundInText(r, ['admission', 'fee'])).toBe(false)
    expect(foundInText(r, ['admission', 'transcript'])).toBe(true)
  })
})

describe('excerpt', () => {
  const long = `${'Intro words. '.repeat(30)}The transcript office opens at nine. ${'Closing words. '.repeat(30)}`
  it('cuts a stretch around the first word, with ellipses where it was cut and whole words at the edges', () => {
    const e = excerpt(long, ['transcript'])!
    expect(e).toContain('transcript office')
    expect(e.startsWith('… ')).toBe(true)
    expect(e.endsWith(' …')).toBe(true)
    expect(e.length).toBeLessThan(200)
    expect(e.replace(/^… | …$/g, '')).not.toMatch(/^\S*\s{2}/)
  })
  it('has no ellipsis for a short text', () => {
    expect(excerpt('The transcript is ready.', ['transcript'])).toBe('The transcript is ready.')
  })
  it('finds Urdu words typed with Arabic letters and returns the original spelling', () => {
    expect(excerpt('داخلہ كا اعلان ہو گیا', ['کا'])).toBe('داخلہ كا اعلان ہو گیا')
  })
  it('is null when no word is there', () => {
    expect(excerpt('nothing here', ['transcript'])).toBeNull()
  })
})
