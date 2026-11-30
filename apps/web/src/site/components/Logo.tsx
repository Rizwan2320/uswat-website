import Image from 'next/image'
import Link from 'next/link'

import { site } from '../content/site'
import { getSpecialTreatment } from '../lib/content'
import OccasionLogo from './OccasionLogo'
import styles from './Logo.module.css'

/* Official crest, supplied by the project owner from the university's Drive on 2026-11-08 (1254 px original, kept out
   of the repo; /images/crest.png is a 256 px circular crop of it). Decorative: the link carries the name. */
export function Crest({ size = 44 }: { size?: number }) {
  return <Image src="/images/crest.png" alt="" width={size} height={size} className={styles.crest} priority />
}

/* The navigation bar shows the crest only (no name, no tagline), as in the design reference. */
export async function Logo({ size = 40 }: { size?: number }) {
  // On a special day the crest can get a badge and ring, or be replaced by a chosen picture (governance/specialDays.ts).
  const { logo } = await getSpecialTreatment()
  return (
    <Link href="/" aria-label={`${site.name} home`} className={styles.logo}>
      {logo ? (
        <OccasionLogo until={logo.until} kind={logo.style} theme={logo.theme} image={logo.day.logo} size={size}>
          <Crest size={size} />
        </OccasionLogo>
      ) : (
        <Crest size={size} />
      )}
    </Link>
  )
}
