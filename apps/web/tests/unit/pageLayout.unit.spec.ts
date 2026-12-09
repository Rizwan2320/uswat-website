import { describe, expect, it } from 'vitest'

import { describeLayout } from '../../src/governance/pageSections'
import {
  DEPARTMENT_BAND_IDS,
  DEPARTMENT_BAND_LABELS,
  DEPARTMENT_DEFAULT_TINT,
  PROGRAMME_BAND_IDS,
  PROGRAMME_BAND_LABELS,
  PROGRAMME_DEFAULT_TINT,
  customId,
  isStandard,
  shownIds,
  toDepartmentLayout,
  toProgrammeLayout,
} from '../../src/site/academics/pageLayout'
import { bandsValidateFor } from '../../src/globals/HomeContent/layout'

const built = (band: string) => ({ blockType: 'builtIn', band })
const doc = (...rows: Record<string, unknown>[]) => ({ layout: { bands: rows } })

describe('the section lists of a department and a programme page (ADR-0041)', () => {
  it('every section has a label and a default tint, and the lists match', () => {
    for (const id of DEPARTMENT_BAND_IDS) {
      expect(DEPARTMENT_BAND_LABELS[id]).toBeTruthy()
      expect(typeof DEPARTMENT_DEFAULT_TINT[id]).toBe('boolean')
    }
    for (const id of PROGRAMME_BAND_IDS) {
      expect(PROGRAMME_BAND_LABELS[id]).toBeTruthy()
      expect(typeof PROGRAMME_DEFAULT_TINT[id]).toBe('boolean')
    }
  })

  it('no list saved is the standard page (null)', () => {
    expect(toDepartmentLayout(null)).toBeNull()
    expect(toDepartmentLayout({})).toBeNull()
    expect(toDepartmentLayout(doc())).toBeNull()
    expect(toProgrammeLayout(doc())).toBeNull()
  })

  it('keeps the chosen order and drops a name the page does not have, or a repeat', () => {
    const l = toDepartmentLayout(doc(built('contact'), built('overview'), built('curriculum'), built('contact'), built('programmes')))
    expect(l?.map((b) => (b.kind === 'builtIn' ? b.band : b.kind))).toEqual(['contact', 'overview', 'programmes'])
    // "curriculum" belongs to a programme page, "labs" to a department page
    const p = toProgrammeLayout(doc(built('labs'), built('curriculum'), built('faq')))
    expect(p?.map((b) => (b.kind === 'builtIn' ? b.band : b.kind))).toEqual(['curriculum', 'faq'])
  })

  it('a section of the editor\'s own sits among the built-in ones and keeps its text; an unsafe link is dropped', () => {
    const l = toDepartmentLayout(
      doc(
        built('overview'),
        { blockType: 'textBand', id: 'a1', heading: 'Open day', body: 'Come and see.', buttonLabel: 'Register', buttonHref: 'javascript:alert(1)' },
        { blockType: 'cardsBand', id: 'c1', heading: 'Why us', cards: [{ title: 'One', text: 'Two' }] },
        built('faq'),
      ),
    )
    expect(l?.map((b) => b.kind)).toEqual(['builtIn', 'text', 'cards', 'builtIn'])
    const text = l?.[1]
    expect(text && text.kind === 'text' && text.button).toBeNull()
    expect(text && text.kind === 'text' && customId(text)).toBe('custom-a1')
  })

  it('a list that only holds unusable rows is the standard page', () => {
    expect(toDepartmentLayout(doc({ blockType: 'textBand', heading: '', body: '' }, built('nonsense')))).toBeNull()
  })

  it('isStandard is true only for every section, in today\'s order', () => {
    const all = toDepartmentLayout(doc(...DEPARTMENT_BAND_IDS.map(built)))!
    expect(isStandard(all, DEPARTMENT_BAND_IDS)).toBe(true)
    const swapped = toDepartmentLayout(doc(...[...DEPARTMENT_BAND_IDS].reverse().map(built)))!
    expect(isStandard(swapped, DEPARTMENT_BAND_IDS)).toBe(false)
    const fewer = toDepartmentLayout(doc(built('overview')))!
    expect(isStandard(fewer, DEPARTMENT_BAND_IDS)).toBe(false)
  })

  it('shownIds: all sections without a list, otherwise only the listed ones', () => {
    expect(shownIds(null, PROGRAMME_BAND_IDS).has('admission')).toBe(true)
    const l = toProgrammeLayout(doc(built('overview'), built('faq')))
    const shown = shownIds(l, PROGRAMME_BAND_IDS)
    expect(shown.has('faq')).toBe(true)
    expect(shown.has('admission')).toBe(false)
  })

  it('the CMS rejects a section listed twice, with its own name', () => {
    const v = bandsValidateFor(DEPARTMENT_BAND_LABELS)
    expect(v([built('labs'), built('faq')])).toBe(true)
    expect(v([built('labs'), built('labs')])).toBe('The band "Laboratories and studios" is in the list twice. Keep one.')
  })
})

describe('the dashboard line about the order of sections', () => {
  it('reads Standard order with no list, and counts the rows with one', () => {
    expect(describeLayout({})).toEqual({ custom: false, text: 'Standard order' })
    expect(describeLayout({ layout: { bands: [] } }).custom).toBe(false)
    expect(describeLayout({ layout: { bands: [{}] } }).text).toBe('Your own order: 1 section')
    expect(describeLayout({ layout: { bands: [{}, {}, {}] } }).text).toBe('Your own order: 3 sections')
  })
})
