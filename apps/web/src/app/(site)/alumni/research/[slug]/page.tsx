import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { AlumniWorkPage } from '@/site/components/AlumniWorkPage'
import { getAlumni, getAlumniWorkBySlug } from '@/site/lib/content'

type Props = { params: Promise<{ slug: string }> }

/* The works come from the admin (Home page content, Our Alumni), or the sample file when none are entered. A work added
   after the last build is rendered on its first visit and kept for five minutes; saving in the admin refreshes this path. */
export const revalidate = 300
export const dynamicParams = true
export const generateStaticParams = async () => (await getAlumni()).works.map((w) => ({ slug: w.slug }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const work = await getAlumniWorkBySlug((await params).slug)
  if (!work) return { title: 'Page not found' }
  return { title: work.title, description: work.summary || undefined }
}

export default async function Page({ params }: Props) {
  const work = await getAlumniWorkBySlug((await params).slug)
  if (!work) notFound()
  return <AlumniWorkPage work={work} />
}
