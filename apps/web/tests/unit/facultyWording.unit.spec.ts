/** The editable wording around faculty articles: an empty box keeps the standard words, a typed one replaces them, Urdu only when typed. */
import { describe, expect, it } from 'vitest'

import { toFacultyWording, type HomeDoc } from '../../src/site/home/homeMap'
import { DEFAULT_WORDING } from '../../src/site/facultyArticles/wording'

const w = (doc: HomeDoc | null) => toFacultyWording(doc, DEFAULT_WORDING)

describe('toFacultyWording', () => {
  it('keeps the standard words with no record, an empty group or blank boxes', () => {
    const standard = { ...DEFAULT_WORDING, bandTitleUr: null }
    expect(w(null)).toEqual(standard)
    expect(w({})).toEqual(standard)
    expect(w({ facultyArticles: { bandTitle: '  ', pageTitle: '', pageIntro: null, bandTitleUr: '' } })).toEqual(standard)
  })

  it('uses what was typed, trimmed, box by box', () => {
    expect(w({ facultyArticles: { bandTitle: ' Voices of Swat ', bandTitleUr: ' سوات کی آوازیں ', pageIntro: 'Our writers.' } })).toEqual({
      bandTitle: 'Voices of Swat',
      bandTitleUr: 'سوات کی آوازیں',
      pageTitle: DEFAULT_WORDING.pageTitle,
      pageIntro: 'Our writers.',
    })
  })
})
