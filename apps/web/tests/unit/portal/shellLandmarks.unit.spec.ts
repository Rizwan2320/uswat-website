import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import PortalRootLayout from '@/app/(portal)/layout'
import { COPY } from '@/modules/portal/copy'

// FP-31: axe's "region" rule said the Sample banner sat outside every landmark on all 58 page-views. A labelled section is a landmark.
describe('portal root layout landmarks', () => {
  const html = renderToStaticMarkup(createElement(PortalRootLayout, null, createElement('main', { id: 'main' }, 'page')))
  it('puts the Sample banner in a labelled region, with its text unchanged', () => {
    expect(html).toContain(`<section class="portal-sample-banner" aria-label="${COPY.sampleBannerLabel}">${COPY.sampleBanner}</section>`)
    expect(COPY.sampleBannerLabel.length).toBeGreaterThan(3)
  })
  it('keeps the skip link first and the page content after the banner', () => {
    const skip = html.indexOf('class="portal-skip"')
    const banner = html.indexOf('portal-sample-banner')
    const page = html.indexOf('id="main"')
    expect(skip).toBeGreaterThan(-1)
    expect(skip).toBeLessThan(banner)
    expect(banner).toBeLessThan(page)
    expect(html).toContain('<html lang="en">')
  })
})
