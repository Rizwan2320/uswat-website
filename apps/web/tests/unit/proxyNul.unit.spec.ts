import { describe, expect, it } from 'vitest'

import { hasBrokenEscape, hasNul } from '../../src/proxy'

describe('proxy: NUL bytes (journey finding F-0, slice 3az)', () => {
  it.each([
    'http://localhost:3000/notices/%00',
    'http://localhost:3000/search?q=%00',
    'http://localhost:3000/api/notices?where%5Btitle%5D%5Bequals%5D=%00',
    'http://localhost:3000/news/a%00b',
    'http://localhost:3000/news/A%00b',
  ])('refuses %s', (u) => expect(hasNul(u)).toBe(true))

  it.each([
    'http://localhost:3000/',
    'http://localhost:3000/news/some-title-100',
    'http://localhost:3000/search?q=10%25+off',
    'http://localhost:3000/notices/%D8%A7%D8%B1%D8%AF%D9%88',
    'http://localhost:3000/search?q=a%200',
  ])('lets %s through', (u) => expect(hasNul(u)).toBe(false))
})

describe('proxy: broken percent-escapes in the path (journey finding F-1b)', () => {
  it.each(['http://localhost:3000/about/%', 'http://localhost:3000/news/%zz', 'http://localhost:3000/notices/%E0%A4%A'])(
    'refuses %s',
    (u) => expect(hasBrokenEscape(u)).toBe(true),
  )
  it.each([
    'http://localhost:3000/news/%E0%A4%A4',
    'http://localhost:3000/notices/a%20b',
    'http://localhost:3000/search?q=%',
    'http://localhost:3000/',
  ])('lets %s through (a bad escape in the query string is the page\'s business)', (u) => expect(hasBrokenEscape(u)).toBe(false))
})
