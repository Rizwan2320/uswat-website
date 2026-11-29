import { describe, expect, it } from 'vitest'

import { isCurrentPath } from '@/site/lib/navCurrent'

describe('isCurrentPath', () => {
  it('marks Home on the home page only', () => {
    expect(isCurrentPath('/', '/')).toBe(true)
    expect(isCurrentPath('/', '/admissions')).toBe(false)
    expect(isCurrentPath('/', '/news/a-story')).toBe(false)
  })
  it('ignores a trailing slash, a query and a hash on either side', () => {
    expect(isCurrentPath('/admissions/', '/admissions')).toBe(true)
    expect(isCurrentPath('/admissions', '/admissions/')).toBe(true)
    expect(isCurrentPath('/admissions?x=1#top', '/admissions')).toBe(true)
    expect(isCurrentPath('/?ref=menu', '/')).toBe(true)
  })
  it('is an exact match: a child page does not mark its parent', () => {
    expect(isCurrentPath('/news', '/news/a-story')).toBe(false)
    expect(isCurrentPath('/news/a-story', '/news')).toBe(false)
  })
  it('never marks external, protocol-relative or non-path links, or an unknown path', () => {
    expect(isCurrentPath('/', '/', true)).toBe(false)
    expect(isCurrentPath('https://example.org/', '/')).toBe(false)
    expect(isCurrentPath('//example.org', '/')).toBe(false)
    expect(isCurrentPath('#top', '/')).toBe(false)
    expect(isCurrentPath('/', null)).toBe(false)
    expect(isCurrentPath('/', undefined)).toBe(false)
  })
})
