import { describe, expect, it } from 'vitest'

import { hasNul } from '../../src/proxy'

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
