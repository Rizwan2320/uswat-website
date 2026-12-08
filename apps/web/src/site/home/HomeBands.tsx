import { Fragment } from 'react'

import AdmissionsBanner from '@/site/components/AdmissionsBanner'
import AlumniShowcase from '@/site/components/AlumniShowcase'
import FeedCards from '@/site/components/FeedCards'
import LeadershipMessage from '@/site/components/LeadershipMessage'
import NewsEvents from '@/site/components/NewsEvents'
import PortalsGrid from '@/site/components/PortalsGrid'
import FacultyBand from '@/site/facultyArticles/FacultyBand'

import CustomBand from './CustomBands'
import styles from './HomeBands.module.css'
import { defaultBands, type BuiltInBand, type HomeBand, isDefaultLayout } from './homeLayout'

const BUILT_IN: Record<BuiltInBand, () => React.ReactNode> = {
  leadership: () => <LeadershipMessage />,
  admissions: () => <AdmissionsBanner />,
  portals: () => <PortalsGrid />,
  announcements: () => <FeedCards />,
  news: () => <NewsEvents />,
  faculty: () => <FacultyBand />,
  alumni: () => <AlumniShowcase />,
}

/** The bands below the statistics card, in the order the website team chose (null: the standard order). */
export default function HomeBands({ bands }: { bands: HomeBand[] | null }) {
  const list = bands ?? defaultBands()
  if (isDefaultLayout(list)) {
    // The standard page, drawn exactly as it always was.
    return <>{list.map((b) => (b.kind === 'builtIn' ? <Fragment key={b.band}>{BUILT_IN[b.band]()}</Fragment> : null))}</>
  }
  return (
    <>
      {list.map((b) => (
        <div key={b.kind === 'builtIn' ? b.band : b.id} className={styles.slot} data-band={b.kind === 'builtIn' ? b.band : b.kind}>
          {b.kind === 'builtIn' ? BUILT_IN[b.band]() : <CustomBand band={b} />}
        </div>
      ))}
    </>
  )
}
