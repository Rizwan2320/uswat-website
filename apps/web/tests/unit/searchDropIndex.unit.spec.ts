import { beforeEach, describe, expect, it, vi } from 'vitest'

const revalidateTag = vi.fn()
vi.mock('next/cache', () => ({ revalidateTag: (...a: unknown[]) => revalidateTag(...a) }))

import { dropSearchIndex, SEARCH_INDEX_TAG } from '../../src/search/dropIndex'

const req = () => ({ payload: { logger: { warn: vi.fn() } } }) as never

describe('dropSearchIndex', () => {
  beforeEach(() => {
    revalidateTag.mockReset()
  })

  it('drops the cached search list and hands the record back', () => {
    const doc = { id: 1 }
    expect(dropSearchIndex({ doc, req: req(), context: {} })).toBe(doc)
    expect(revalidateTag).toHaveBeenCalledWith(SEARCH_INDEX_TAG, 'max')
  })
  it('does nothing when revalidation is switched off (importer, seeds, tests)', () => {
    dropSearchIndex({ doc: {}, req: req(), context: { disableRevalidate: true } })
    expect(revalidateTag).not.toHaveBeenCalled()
  })
  it('never fails the save when there is no Next request to refresh', () => {
    revalidateTag.mockImplementation(() => {
      throw new Error('outside a request')
    })
    const warn = vi.fn()
    const doc = { id: 7 }
    const out = dropSearchIndex({ doc, req: { payload: { logger: { warn } } } as never, context: {} })
    expect(out).toBe(doc)
    expect(warn).toHaveBeenCalledTimes(1)
  })
  it('uses the tag the site reads the index under', () => {
    expect(SEARCH_INDEX_TAG).toBe('search-index')
  })
})
