import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { getFacultyWording } from '@/site/lib/content'
import FacultyListing from '@/site/facultyArticles/FacultyListing'
import { facultyHref, parseFacultyParams } from '@/site/facultyArticles/params'
import { filterChoices, listFacultyArticles } from '@/site/facultyArticles/queries'

export const revalidate = 300

type SearchParams = Promise<Record<string, string | string[] | undefined>>

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const params = parseFacultyParams(await searchParams)
  const wording = await getFacultyWording()
  return {
    title: wording.pageTitle,
    description: wording.pageIntro,
    alternates: { canonical: facultyHref(params) },
  }
}

export default async function ArticlesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = parseFacultyParams(await searchParams)
  const [listing, choices, wording] = await Promise.all([listFacultyArticles(params), filterChoices(), getFacultyWording()])
  // A page past the end, or any later page of an empty list, is not a page.
  if (params.page > 1 && params.page > listing.totalPages) notFound()
  return <FacultyListing params={params} listing={listing} choices={choices} wording={wording} />
}
