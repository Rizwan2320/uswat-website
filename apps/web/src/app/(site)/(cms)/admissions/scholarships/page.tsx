import type { Metadata } from 'next'

import ScholarshipsPage from '@/site/scholarships/ScholarshipsPage'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Scholarships and financial aid',
  description: 'The scholarships and loan schemes the University of Swat lists, the forms, the current notices and who to ask. Amounts and deadlines are not published, so none are shown.',
  alternates: { canonical: '/admissions/scholarships' },
}

export default function Page() {
  return <ScholarshipsPage />
}
