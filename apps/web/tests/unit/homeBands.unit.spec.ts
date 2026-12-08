/** The home bands: the standard order is drawn exactly as before (no slots); a changed order or a custom band goes in slots, in order. */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('../../src/site/components/AdmissionsBanner', () => ({ default: () => h('i', { 'data-mock': 'admissions' }) }))
vi.mock('../../src/site/components/AlumniShowcase', () => ({ default: () => h('i', { 'data-mock': 'alumni' }) }))
vi.mock('../../src/site/components/FeedCards', () => ({ default: () => h('i', { 'data-mock': 'announcements' }) }))
vi.mock('../../src/site/components/LeadershipMessage', () => ({ default: () => h('i', { 'data-mock': 'leadership' }) }))
vi.mock('../../src/site/components/NewsEvents', () => ({ default: () => h('i', { 'data-mock': 'news' }) }))
vi.mock('../../src/site/components/PortalsGrid', () => ({ default: () => h('i', { 'data-mock': 'portals' }) }))
vi.mock('../../src/site/facultyArticles/FacultyBand', () => ({ default: () => h('i', { 'data-mock': 'faculty' }) }))

import CustomBand from '../../src/site/home/CustomBands'
import HomeBands from '../../src/site/home/HomeBands'
import { defaultBands, toHomeLayout } from '../../src/site/home/homeLayout'

const order = (html: string) => [...html.matchAll(/data-mock="(\w+)"/g)].map((m) => m[1])

describe('HomeBands', () => {
  it('draws the standard page with no slots when nothing is saved', () => {
    const html = renderToStaticMarkup(h(HomeBands, { bands: null }))
    expect(order(html)).toEqual(['leadership', 'admissions', 'portals', 'announcements', 'news', 'faculty', 'alumni'])
    expect(html).not.toContain('data-band')
  })

  it('draws the standard page with no slots when the saved list is exactly the standard page', () => {
    const html = renderToStaticMarkup(h(HomeBands, { bands: defaultBands() }))
    expect(html).not.toContain('data-band')
  })

  it('puts the bands in the saved order, in slots, and leaves out the ones not listed', () => {
    const bands = toHomeLayout({ layout: { bands: [{ blockType: 'builtIn', band: 'alumni' }, { blockType: 'builtIn', band: 'leadership' }] } })!
    const html = renderToStaticMarkup(h(HomeBands, { bands: bands }))
    expect(order(html)).toEqual(['alumni', 'leadership'])
    expect(html.match(/data-band="/g)?.length).toBe(2)
  })

  it('puts a custom band among the built-in ones', () => {
    const bands = toHomeLayout({
      layout: { bands: [{ blockType: 'builtIn', band: 'news' }, { blockType: 'textBand', id: 'c1', heading: 'Open day', body: 'Come and see.' }, { blockType: 'builtIn', band: 'portals' }] },
    })!
    const html = renderToStaticMarkup(h(HomeBands, { bands: bands }))
    expect(html.indexOf('data-mock="news"')).toBeLessThan(html.indexOf('Open day'))
    expect(html.indexOf('Open day')).toBeLessThan(html.indexOf('data-mock="portals"'))
  })
})

describe('CustomBand', () => {
  const only = (row: Record<string, unknown>) => toHomeLayout({ layout: { bands: [row] } })![0] as Parameters<typeof CustomBand>[0]['band']

  it('draws a text band with its heading, paragraphs and a button to a path on this site', () => {
    const html = renderToStaticMarkup(h(CustomBand, { band: only({ blockType: 'textBand', id: 'a', heading: 'Open day', body: 'One.\n\nTwo.', buttonLabel: 'Register', buttonHref: '/events', tone: 'green' }) }))
    expect(html).toContain('<h2')
    expect(html).toContain('Open day')
    expect(html.match(/<p /g)?.length).toBe(2)
    expect(html).toContain('href="/events"')
    expect(html).toContain('aria-labelledby="home-band-a"')
  })

  it('draws a picture band with its alt text and caption', () => {
    const html = renderToStaticMarkup(h(CustomBand, { band: only({ blockType: 'pictureBand', id: 'b', heading: 'Campus', picture: { url: '/api/media/file/a.png', rightsStatus: 'licensed', alt: 'The main building' }, caption: 'Morning light' }) }))
    expect(html).toContain('alt="The main building"')
    expect(html).toContain('Morning light')
  })

  it('draws a cards band with a link only on the cards that have one', () => {
    const html = renderToStaticMarkup(
      h(CustomBand, { band: only({ blockType: 'cardsBand', id: 'c', heading: 'Why Swat', cards: [{ title: 'A', text: 'a', href: '/academics' }, { title: 'B', text: 'b' }] }) }),
    )
    expect(html.match(/<li /g)?.length).toBe(2)
    expect(html.match(/Learn more/g)?.length).toBe(1)
  })
})
