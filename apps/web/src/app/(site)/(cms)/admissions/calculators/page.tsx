import type { Metadata } from 'next'

import CalculatorsPage from '@/site/calculators/CalculatorsPage'

export const metadata: Metadata = {
  title: 'Admission calculators',
  description: 'Work out a merit aggregate and a fee total. Sample numbers until the university supplies its formula and fee schedule.',
  alternates: { canonical: '/admissions/calculators' },
}

export default function Page() {
  return <CalculatorsPage />
}
