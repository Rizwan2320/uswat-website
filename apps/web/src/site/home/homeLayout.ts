/* The order of the bands on the home page, and the bands the website team adds themselves.

   The built-in bands (the ones the site already has) are chosen by name; custom bands carry their own text. The Hero and the
   statistics card are not in this list: the card overlaps the Hero, so they always come first. An empty list in the CMS means
   today's order. Once the list has rows it is the whole page below the statistics card: a built-in band not in it is hidden.
   Pure functions only, so the page, the tests and the CMS field share one set of rules. */
import { safeHref } from '../../utilities/safeHref'
import { photoOf } from '../people/shape'

export const BUILT_IN_BANDS = ['leadership', 'admissions', 'portals', 'announcements', 'news', 'faculty', 'alumni'] as const
export type BuiltInBand = (typeof BUILT_IN_BANDS)[number]

/** Today's order. */
export const DEFAULT_ORDER: readonly BuiltInBand[] = BUILT_IN_BANDS

export const BUILT_IN_LABELS: Record<BuiltInBand, string> = {
  leadership: 'Message from the Vice Chancellor',
  admissions: 'Admissions banner',
  portals: 'Portals',
  announcements: 'Announcements',
  news: 'News and Events',
  faculty: 'From our Faculty (articles)',
  alumni: 'Our Alumni',
}

export const MAX_BANDS = 20
export const MAX_CARDS = 4
export type Tone = 'light' | 'green'

export type CustomBand =
  | {
      kind: 'text'
      id: string
      heading: string
      headingUr: string | null
      body: string[]
      bodyUr: string[] | null
      button: { label: string; labelUr: string | null; href: string } | null
      tone: Tone
    }
  | { kind: 'picture'; id: string; heading: string | null; headingUr: string | null; src: string; alt: string; caption: string | null; captionUr: string | null }
  | {
      kind: 'cards'
      id: string
      heading: string | null
      headingUr: string | null
      cards: { title: string; titleUr: string | null; text: string; textUr: string | null; href: string | null }[]
    }

/** A band list for any page: the page's own built-in bands (by name) and bands of the editor's own. */
export type PageBand<B extends string> = { kind: 'builtIn'; band: B } | CustomBand
export type HomeBand = PageBand<BuiltInBand>

type Row = Record<string, unknown> & { blockType?: string }
export type LayoutDoc = { layout?: { bands?: Row[] | null } | null } | null | undefined

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const paragraphs = (v: unknown): string[] =>
  typeof v === 'string' ? v.split(/\n\s*\n|\r?\n/).map((p) => p.trim()).filter(Boolean) : []
const idOf = (r: Row, i: number) => str(r.id) ?? `band-${i}`

/** The bands to draw, in order, or null for "no list saved: keep the standard order". `allowed` is the page's own built-in band names; a name not in it, or listed twice, is dropped. Rows that cannot be drawn (no text, an unsafe link, a picture whose rights are blocking) are dropped. */
export function toBands<B extends string>(doc: LayoutDoc, allowed: readonly B[]): PageBand<B>[] | null {
  const rows = doc?.layout?.bands
  if (!Array.isArray(rows) || rows.length === 0) return null
  const out: PageBand<B>[] = []
  const seen = new Set<string>()
  rows.slice(0, MAX_BANDS).forEach((r, i) => {
    if (r.blockType === 'builtIn') {
      const band = r.band as B
      if ((allowed as readonly string[]).includes(band) && !seen.has(band)) {
        seen.add(band)
        out.push({ kind: 'builtIn', band })
      }
    } else if (r.blockType === 'textBand') {
      const heading = str(r.heading)
      const body = paragraphs(r.body)
      if (!heading || body.length === 0) return
      const label = str(r.buttonLabel)
      const href = safeHref(str(r.buttonHref) ?? undefined)
      const bodyUr = paragraphs(r.bodyUr)
      out.push({
        kind: 'text',
        id: idOf(r, i),
        heading,
        headingUr: str(r.headingUr),
        body,
        bodyUr: bodyUr.length ? bodyUr : null,
        button: label && href ? { label, labelUr: str(r.buttonLabelUr), href } : null,
        tone: r.tone === 'green' ? 'green' : 'light',
      })
    } else if (r.blockType === 'pictureBand') {
      const pic = photoOf({ id: 0, photo: r.picture } as never, str(r.heading) ?? str(r.caption) ?? '')
      if (!pic) return
      out.push({ kind: 'picture', id: idOf(r, i), heading: str(r.heading), headingUr: str(r.headingUr), src: pic.src, alt: pic.alt, caption: str(r.caption), captionUr: str(r.captionUr) })
    } else if (r.blockType === 'cardsBand') {
      const cards = (Array.isArray(r.cards) ? (r.cards as Row[]) : []).slice(0, MAX_CARDS).flatMap((c) => {
        const title = str(c.title)
        const text = str(c.text)
        if (!title || !text) return []
        return [{ title, titleUr: str(c.titleUr), text, textUr: str(c.textUr), href: safeHref(str(c.href) ?? undefined) }]
      })
      if (cards.length === 0) return
      out.push({ kind: 'cards', id: idOf(r, i), heading: str(r.heading), headingUr: str(r.headingUr), cards })
    }
  })
  return out.length ? out : null
}

/** The bands to draw on the home page, or null for today's order. */
export const toHomeLayout = (doc: LayoutDoc): HomeBand[] | null => toBands(doc, BUILT_IN_BANDS)

/** True when the list is exactly today's page: every built-in band, in today's order, nothing else. That page is drawn as it always was. */
export function isDefaultLayout(bands: readonly HomeBand[]): boolean {
  return bands.length === DEFAULT_ORDER.length && bands.every((b, i) => b.kind === 'builtIn' && b.band === DEFAULT_ORDER[i])
}

export const defaultBands = (): HomeBand[] => DEFAULT_ORDER.map((band) => ({ kind: 'builtIn', band }))
