import { describe, expect, it } from 'vitest'

import { ur } from '../../src/site/content/i18n'

/* Urdu lines are keyed by the English text. A `{name}` in the English must come back in the Urdu line, or the page would
   show a sentence with a hole in it (docs/briefs/urdu-department-labels.md). */
const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('Urdu dictionary placeholders', () => {
  it('keeps every {placeholder} of the English key in the Urdu line', () => {
    const bad = Object.entries(ur).filter(([k, v]) => JSON.stringify(holes(k)) !== JSON.stringify(holes(v)))
    expect(bad.map(([k]) => k)).toEqual([])
  })

  it('has no empty Urdu line and none identical to its English key', () => {
    const bad = Object.entries(ur).filter(([k, v]) => !v.trim() || v === k)
    expect(bad.map(([k]) => k)).toEqual([])
  })
})
