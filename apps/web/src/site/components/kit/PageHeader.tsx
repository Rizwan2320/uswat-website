import type { ReactNode } from 'react'

import { HeroBanner } from '../../academics/blocks'
import { pageHero } from '../../academics/heroSpec'

import { type Crumb } from './Breadcrumbs'

const NON_LATIN = /[\u0600-\u06FF]/

/* Top of every inner page that has no profile of its own: the one-photograph hero ("University of Swat" over the title). A long title (a news
   headline) or an Urdu one drops that first line, and the hero shrinks a very long one. Exactly one per page; it renders the page's only h1. */
export default function PageHeader({ title, lede, crumbs, children }: { title: string; lede?: string; crumbs?: Crumb[]; children?: ReactNode }) {
  return (
    <HeroBanner hero={pageHero(title, undefined, title.length > 40 || NON_LATIN.test(title) ? '' : 'University of Swat')} crumbs={crumbs} showCrumbs lead={lede}>
      {children}
    </HeroBanner>
  )
}
