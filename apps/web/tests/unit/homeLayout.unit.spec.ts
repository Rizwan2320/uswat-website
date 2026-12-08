/** The home page layout rules: an empty list keeps today's page; once there are rows the list is the page, in that order. */
import { describe, expect, it } from 'vitest'

import { bandsValidate } from '../../src/globals/HomeContent/layout'
import { BUILT_IN_BANDS, DEFAULT_ORDER, defaultBands, isDefaultLayout, toHomeLayout } from '../../src/site/home/homeLayout'

const built = (band: string) => ({ blockType: 'builtIn', band })
const layout = (...bands: Record<string, unknown>[]) => ({ layout: { bands } })
const media = (o: Record<string, unknown> = {}) => ({ url: '/api/media/file/a.png', rightsStatus: 'licensed', alt: 'A hall', ...o })

describe('toHomeLayout', () => {
  it('is null (keep today\'s page) with no record, no group, no list or an empty list', () => {
    expect(toHomeLayout(null)).toBeNull()
    expect(toHomeLayout(undefined)).toBeNull()
    expect(toHomeLayout({})).toBeNull()
    expect(toHomeLayout({ layout: null })).toBeNull()
    expect(toHomeLayout(layout())).toBeNull()
  })

  it('keeps the order of the rows, and a band that is not listed is hidden', () => {
    const out = toHomeLayout(layout(built('alumni'), built('leadership'), built('news')))!
    expect(out.map((b) => (b.kind === 'builtIn' ? b.band : b.kind))).toEqual(['alumni', 'leadership', 'news'])
  })

  it('drops an unknown band name and a band listed twice', () => {
    const out = toHomeLayout(layout(built('news'), built('nope'), built('news'), built('portals')))!
    expect(out.map((b) => (b.kind === 'builtIn' ? b.band : ''))).toEqual(['news', 'portals'])
  })

  it('reads a text band: paragraphs, a safe button, the tone and the Urdu lines', () => {
    const out = toHomeLayout(
      layout({ blockType: 'textBand', id: 'x1', heading: ' Open day ', headingUr: 'کھلا دن', body: 'First.\n\nSecond.', bodyUr: 'پہلا۔', buttonLabel: 'Register', buttonHref: '/events', tone: 'green' }),
    )!
    expect(out).toEqual([
      { kind: 'text', id: 'x1', heading: 'Open day', headingUr: 'کھلا دن', body: ['First.', 'Second.'], bodyUr: ['پہلا۔'], button: { label: 'Register', labelUr: null, href: '/events' }, tone: 'green' },
    ])
  })

  it('drops a text band with no heading or no text, and keeps a band without a button when the link is unsafe', () => {
    expect(toHomeLayout(layout({ blockType: 'textBand', heading: '', body: 'x' }, built('news')))!.length).toBe(1)
    expect(toHomeLayout(layout({ blockType: 'textBand', heading: 'H', body: '' }, built('news')))!.length).toBe(1)
    const out = toHomeLayout(layout({ blockType: 'textBand', id: 'y', heading: 'H', body: 'B', buttonLabel: 'Go', buttonHref: 'javascript:alert(1)' }))!
    expect(out[0]).toMatchObject({ kind: 'text', button: null, tone: 'light' })
  })

  it('draws a picture band only when the picture is safe to show', () => {
    const ok = toHomeLayout(layout({ blockType: 'pictureBand', id: 'p', heading: 'Campus', picture: media(), caption: 'Morning' }))!
    expect(ok[0]).toMatchObject({ kind: 'picture', src: '/api/media/file/a.png', alt: 'A hall', caption: 'Morning' })
    expect(toHomeLayout(layout({ blockType: 'pictureBand', picture: media({ rightsStatus: 'unknown' }) }, built('news')))!.length).toBe(1)
    expect(toHomeLayout(layout({ blockType: 'pictureBand', picture: media({ url: 'javascript:x' }) }, built('news')))!.length).toBe(1)
    expect(toHomeLayout(layout({ blockType: 'pictureBand', picture: 7 }, built('news')))!.length).toBe(1)
  })

  it('reads a cards band: at most four cards, a card needs a title and text, an unsafe link is dropped', () => {
    const cards = [1, 2, 3, 4, 5].map((n) => ({ title: `T${n}`, text: `X${n}`, href: n === 2 ? 'data:text/html,x' : '/academics' }))
    const out = toHomeLayout(layout({ blockType: 'cardsBand', id: 'c', heading: 'Why Swat', cards: [{ title: '', text: 'no title' }, ...cards] }))!
    const b = out[0] as Extract<(typeof out)[number], { kind: 'cards' }>
    expect(b.cards.map((c) => c.title)).toEqual(['T1', 'T2', 'T3'])
    expect(b.cards[1]!.href).toBeNull()
    expect(toHomeLayout(layout({ blockType: 'cardsBand', cards: [] }))).toBeNull()
  })

  it('is null when every row is unusable, so the page is never empty by accident', () => {
    expect(toHomeLayout(layout({ blockType: 'textBand', heading: '', body: '' }, built('nope')))).toBeNull()
  })

  it('caps the list at twenty rows', () => {
    const rows = Array.from({ length: 30 }, (_, i) => ({ blockType: 'textBand', id: `t${i}`, heading: `H${i}`, body: 'B' }))
    expect(toHomeLayout(layout(...rows))!.length).toBe(20)
  })
})

describe('isDefaultLayout', () => {
  it('is true only for every built-in band, in today\'s order, and nothing else', () => {
    expect(isDefaultLayout(defaultBands())).toBe(true)
    expect(isDefaultLayout(toHomeLayout(layout(...DEFAULT_ORDER.map(built)))!)).toBe(true)
    expect(isDefaultLayout(toHomeLayout(layout(...[...DEFAULT_ORDER].reverse().map(built)))!)).toBe(false)
    expect(isDefaultLayout(toHomeLayout(layout(...DEFAULT_ORDER.slice(1).map(built)))!)).toBe(false)
    expect(isDefaultLayout(toHomeLayout(layout(...DEFAULT_ORDER.map(built), { blockType: 'textBand', id: 'a', heading: 'H', body: 'B' }))!)).toBe(false)
  })

  it('knows the seven bands the page has today', () => {
    expect(BUILT_IN_BANDS).toEqual(['leadership', 'admissions', 'portals', 'announcements', 'news', 'faculty', 'alumni'])
  })
})

describe('bandsValidate (the rule the CMS applies on publish)', () => {
  it('accepts a list with each built-in band once, any number of custom bands, and an empty list', () => {
    expect(bandsValidate([])).toBe(true)
    expect(bandsValidate(undefined)).toBe(true)
    expect(bandsValidate([built('news'), { blockType: 'textBand' }, { blockType: 'textBand' }, built('portals')])).toBe(true)
  })

  it('refuses a built-in band listed twice, naming it', () => {
    expect(bandsValidate([built('news'), built('portals'), built('news')])).toMatch(/News and Events.*twice/)
  })
})
