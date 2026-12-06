import { describe, expect, it } from 'vitest'

import { blocksText, recordText } from '../../src/search/bodyText'
import { parseMarkup } from '../../src/modules/portal/articles/markup'
import { resultHref, typeLabel, TYPE_PARAMS } from '../../src/site/search/shape'

describe('search text of a faculty article', () => {
  it('reads inline nodes, lists and links, and keeps blocks apart', () => {
    const blocks = parseMarkup('## Head\n\nSome **bold** and [a link](https://example.org/x) text.\n\n- one\n- two')
    expect(blocksText(blocks)).toBe('Head Some bold and a link text. one two')
  })
  it('is the summary and the blocks, never the body', () => {
    const t = recordText('articles', { summary: 'The summary.', blocks: parseMarkup('Block text.'), body: 'RAW-BODY-ONLY' })
    expect(t).toBe('The summary. Block text.')
  })
  it('gives nothing for a tree it does not understand', () => {
    expect(blocksText('x')).toBe('')
    expect(blocksText([null, 3, { c: 'nope' }, { items: [1, [{ t: 'text', v: 'ok' }]] }])).toBe('ok')
    expect(recordText('articles', {})).toBe('')
  })
  it('has an address, a label and a filter on the search page', () => {
    expect(resultHref('articles', 'a-b')).toBe('/articles/a-b')
    expect(typeLabel('articles')).toBe('Article')
    expect(TYPE_PARAMS.articles).toEqual(['articles'])
  })
})
