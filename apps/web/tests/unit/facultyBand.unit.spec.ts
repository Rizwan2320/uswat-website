/**
 * The home page band for faculty articles: nothing at all while there are no approved articles, and each card links to its
 * article, reads right to left for an Urdu article, and says Sample when the author is a Sample person.
 */
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ArticleCard } from '../../src/site/facultyArticles/shape'

const latest = vi.fn<(n?: number) => Promise<ArticleCard[]>>()
vi.mock('../../src/site/facultyArticles/queries', () => ({ latestArticles: (n?: number) => latest(n) }))

const wording = vi.fn()
vi.mock('../../src/site/lib/content', () => ({ getFacultyWording: () => wording() }))

import FacultyBand from '../../src/site/facultyArticles/FacultyBand'

const card = (o: Partial<ArticleCard> = {}): ArticleCard => ({
  id: '1', slug: 'a-first-article', title: 'A first article', summary: 'A summary.', topic: 'research', topicLabel: 'Research', language: 'en',
  readingMinutes: 3, approvedAt: '2026-12-01T00:00:00.000Z', authorName: 'Dr Example', authorSlug: 'dr-example', authorPhoto: null, picture: null, pinned: false, departmentName: 'Physics', departmentSlug: 'physics', sample: false, ...o,
})
const html = async () => renderToStaticMarkup(await FacultyBand())

beforeEach(() => {
  latest.mockReset()
  wording.mockReset()
  wording.mockResolvedValue({ bandTitle: 'From our Faculty', bandTitleUr: null, pageTitle: 'Articles', pageIntro: 'x' })
})

describe('FacultyBand', () => {
  it('draws nothing when there are no approved articles', async () => {
    latest.mockResolvedValue([])
    expect(await html()).toBe('')
  })

  it('asks for three, links each card to its article and ends with one link to all articles', async () => {
    latest.mockResolvedValue([card(), card({ id: '2', slug: 'second' })])
    const out = await html()
    expect(latest).toHaveBeenCalledWith(3)
    expect(out).toContain('href="/articles/a-first-article"')
    expect(out).toContain('href="/articles/second"')
    expect(out).toContain('href="/articles"')
    expect(out).toContain('Dr Example')
    expect(out).toContain('>By<')
    expect(out).toContain('>Article<')
    expect(out).not.toContain('>Research<')
    expect(out).toContain('Physics')
    expect(out).not.toContain('Sample')
  })

  it('reads an Urdu article right to left, and labels a Sample author', async () => {
    latest.mockResolvedValue([card({ language: 'ur', title: 'اردو مضمون', sample: true })])
    const out = await html()
    expect(out).toContain('lang="ur"')
    expect(out).toContain('dir="rtl"')
    expect(out).toContain('Sample')
  })

  it('does not put a link inside the card link (the byline is plain text)', async () => {
    latest.mockResolvedValue([card()])
    const out = await html()
    expect(out.match(/<a /g)?.length).toBe(2) // the card's own link and "View all articles"
  })
  it('shows the author photo when there is one, and the initials on a colour tile when there is not', async () => {
    latest.mockResolvedValue([card({ authorPhoto: { src: '/media/dr-example.jpg', alt: 'Dr Example' } }), card({ id: '2', slug: 'second', authorPhoto: null, authorName: 'Dr Amina Khan' })])
    const out = await html()
    expect(out).toContain('src="/media/dr-example.jpg"')
    expect(out).toContain('>AK<')
    // The picture is decorative: the author's name is already in the text.
    expect(out).not.toContain('alt="Dr Example"')
  })

  it('uses the heading the website team typed, and the standard one while the box is empty', async () => {
    latest.mockResolvedValue([card()])
    expect(await html()).toContain('>From our Faculty<')
    wording.mockResolvedValue({ bandTitle: 'Voices of Swat', bandTitleUr: null, pageTitle: 'Articles', pageIntro: 'x' })
    const out = await html()
    expect(out).toContain('>Voices of Swat<')
    expect(out).not.toContain('From our Faculty')
  })
})
