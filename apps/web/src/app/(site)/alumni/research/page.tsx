import type { Metadata } from 'next'

import { AlumniWorkList } from '@/site/components/AlumniWorkPage'
import { getAlumni } from '@/site/lib/content'

export const revalidate = 300

export const metadata: Metadata = {
  title: 'Alumni research',
  description: 'Thesis and research by graduates of the University of Swat.',
}

export default async function Page() {
  return <AlumniWorkList works={(await getAlumni()).works} />
}
