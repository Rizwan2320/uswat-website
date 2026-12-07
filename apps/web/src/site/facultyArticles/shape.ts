/**
 * Turns an `articles` row (read with depth 2, so the author and the author's department are filled) into what the pages draw.
 * Pure: no I/O. The block tree is checked again here with the same allow-list the receiver used, so a row that was changed
 * outside the receiver can never put anything but plain blocks on a page. `body` is never read.
 */
import { validateBlocks, type Block } from '@/modules/portal/articles/markup'
import type { ArticleLanguage, ArticleTopic } from '@/modules/portal/articles/types'
import { ARTICLE_TOPIC_LABELS } from '@/collections/articleTopics'

import { isSample, rel, str, type Doc } from '../organisation/shape'
import { samplePortraitOf } from '../people/samplePortraits'
import { photoOf } from '../people/shape'

export type ArticleCard = {
  id: string
  slug: string
  title: string
  summary: string
  topic: ArticleTopic | null
  topicLabel: string | null
  language: ArticleLanguage
  readingMinutes: number
  approvedAt: string
  authorName: string | null
  authorSlug: string | null
  /** The author's photo, only when the author made it public and its rights allow it; a Sample author may carry a stand-in portrait. */
  authorPhoto: { src: string; alt: string } | null
  /** The picture the website team added to the article, drawn only with a safe address and rights that are not blocking. */
  picture: { src: string; alt: string } | null
  /** Pinned to the home band by the website team. */
  pinned: boolean
  departmentName: string | null
  departmentSlug: string | null
  sample: boolean
}

export type ArticleView = ArticleCard & { blocks: Block[]; keywords: string[] }

const TOPICS = Object.keys(ARTICLE_TOPIC_LABELS) as ArticleTopic[]

export function toCard(d: Doc): ArticleCard | null {
  const slug = str(d.slug)
  const title = str(d.title)
  const summary = str(d.summary)
  const approvedAt = str(d.approvedAt)
  if (!slug || !title || !summary || !approvedAt) return null
  const author = rel(d.author)
  const dept = rel(author?.department)
  const topic = (TOPICS as string[]).includes(String(d.topic)) ? (d.topic as ArticleTopic) : null
  const minutes = typeof d.readingMinutes === 'number' && d.readingMinutes >= 1 ? Math.round(d.readingMinutes) : 1
  return {
    id: String(d.id),
    slug,
    title,
    summary,
    topic,
    topicLabel: topic ? ARTICLE_TOPIC_LABELS[topic] : null,
    language: d.language === 'ur' ? 'ur' : 'en',
    readingMinutes: minutes,
    approvedAt,
    authorName: author ? str(author.name) : null,
    authorSlug: author ? str(author.slug) : null,
    authorPhoto: author ? (photoOf(author, str(author.name) ?? '') ?? (isSample(author) && str(author.slug) ? samplePortraitOf(str(author.slug)!, str(author.name) ?? '') : null)) : null,
    picture: photoOf({ id: d.id, photo: d.picture }, title),
    pinned: d.pinnedToHome === true,
    // The department comes from the author's record. The message's own `department` text is only a fallback label.
    departmentName: str(dept?.name) ?? str(d.department),
    departmentSlug: str(dept?.slug),
    sample: author ? isSample(author) : false,
  }
}

/** One article for its own page, or null when the row cannot be drawn (no title, or a block tree that fails the allow-list). */
export function toView(d: Doc): ArticleView | null {
  const card = toCard(d)
  const blocks = validateBlocks(d.blocks)
  if (!card || !blocks) return null
  const keywords = Array.isArray(d.keywords) ? (d.keywords as { keyword?: unknown }[]).flatMap((k) => (str(k.keyword) ? [str(k.keyword)!] : [])) : []
  return { ...card, blocks, keywords }
}
