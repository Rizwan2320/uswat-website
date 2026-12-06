import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import FacultyArticlePage from '@/site/facultyArticles/FacultyArticlePage'
import { articleHref } from '@/site/facultyArticles/params'
import { getFacultyArticle, newestFacultySlugs } from '@/site/facultyArticles/queries'

export const revalidate = 300

type Params = Promise<{ slug?: string }>

const decode = (slug: string) => {
  try {
    return decodeURIComponent(slug)
  } catch {
    return slug
  }
}

export const generateStaticParams = newestFacultySlugs

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const article = await getFacultyArticle(decode((await params).slug ?? ''))
  if (!article) return { title: 'Not found' }
  return {
    title: article.title,
    description: article.summary,
    alternates: { canonical: articleHref(article.slug) },
    openGraph: { type: 'article', title: article.title, description: article.summary },
  }
}

export default async function ArticleRoute({ params }: { params: Params }) {
  const article = await getFacultyArticle(decode((await params).slug ?? ''))
  if (!article) notFound()
  return <FacultyArticlePage article={article} />
}
