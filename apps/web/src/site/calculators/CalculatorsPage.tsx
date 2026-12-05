import Link from 'next/link'

import PageHeader from '../components/kit/PageHeader'
import { T } from '../components/I18n'

import FeeCalculator from './FeeCalculator'
import MeritCalculator from './MeritCalculator'
import { isSample } from './config'
import { readCalculators } from './content'
import styles from './Calculators.module.css'

export default async function CalculatorsPage() {
  const { merit, fees } = await readCalculators()
  const sample = isSample(merit.provenance) || isSample(fees.provenance)
  return (
    <>
      <PageHeader title="Admission calculators" crumbs={[{ label: 'Home', href: '/' }, { label: 'Admissions', href: '/admissions' }, { label: 'Calculators' }]} />
      <div className="container">
        <div className={styles.wrap}>
          {sample ? (
            <p className={styles.banner} role="note">
              {isSample(merit.provenance) && isSample(fees.provenance) ? (
                <T k="Sample numbers. The university has not yet supplied its merit formula or its fee schedule, so the weights and fees here are placeholders. Do not use them to plan an application." />
              ) : isSample(merit.provenance) ? (
                <T k="Sample numbers in the merit calculator. Its formula is not yet confirmed as official, so the weights there are placeholders. Do not use them to plan an application." />
              ) : (
                <T k="Sample numbers in the fee calculator. Its fee schedule is not yet confirmed as official, so the fees there are placeholders. Do not use them to plan an application." />
              )}
            </p>
          ) : null}
          <div className={styles.grid}>
            <MeritCalculator merit={merit} />
            <FeeCalculator fees={fees} />
          </div>
          <p className={styles.fine}>
            <T k="These calculators work in your browser; nothing you type is sent or saved. They are not an offer of admission: the university's own merit list decides." />{' '}
            <Link href="/admissions">
              <T k="Admissions" />
            </Link>
          </p>
        </div>
      </div>
    </>
  )
}
