/* Pure matching and ranking for site search. Works on rows already read from the CMS, so unit tests need no database. */
import { editDistance, fold, foldWithMap, queryWords, typoAllowance, words } from './normalize'
import { bodyKey, type BodyIndex } from './bodyIndex'

/** One searchable published record, as kept in the cached index. */
export type Row = {
  id: number | string
  type: string // collection slug: pages, posts, notices, events, jobs, tenders
  href: string
  title: string
  description: string | null
  slug: string
  /** The record's id in its own collection (to look up its end date). */
  docId?: number | string
  /** When the record ends (its governance expiry), ISO. */
  endsAt?: string | null
  /** Archived by the lifecycle sweep. */
  archived?: boolean
  /** An invented record from the sample seed: labelled on screen. */
  sample?: boolean
}

export type EndedLabel = 'Closed' | 'Ended' | 'Archived'

/** Points taken off a record that has ended, so a live record of equal relevance comes first. Small: a much better match still wins. */
export const ENDED_PENALTY = 6

/** Closed for a job or tender past its date, Ended for an event past its end, Archived for anything the sweep archived; else null. */
export function endedLabel(r: Pick<Row, 'type' | 'endsAt' | 'archived'>, now: Date): EndedLabel | null {
  const over = r.endsAt ? Date.parse(r.endsAt) <= now.getTime() : false
  if (!over && !r.archived) return null
  if (r.type === 'jobs' || r.type === 'tenders') return 'Closed'
  if (r.type === 'events' && over) return 'Ended'
  return 'Archived'
}

type Prepared = {
  row: Row
  title: string // folded
  titleWords: string[]
  desc: string // folded
  descWords: string[]
  slugWords: string[]
}

export const prepare = (row: Row): Prepared => ({
  row,
  title: fold(row.title),
  titleWords: words(row.title),
  desc: fold(row.description ?? ''),
  descWords: words(row.description ?? ''),
  slugWords: words(row.slug),
})

/* Folding every title, summary and address is most of the cost of a search (about 190 ms of 230 for 5 600 records), and the text
   rarely changes, so the folded form is kept by its text. Bounded: when full it starts again. The row itself is always the caller's. */
const PREPARED = new Map<string, Prepared>()
export const MAX_PREPARED = 20_000
const prepareCached = (row: Row): Prepared => {
  const key = `${row.title}\u0000${row.description ?? ''}\u0000${row.slug}`
  let p = PREPARED.get(key)
  if (!p) {
    if (PREPARED.size >= MAX_PREPARED) PREPARED.clear()
    p = prepare(row)
    PREPARED.set(key, p)
  }
  return p.row === row ? p : { ...p, row }
}

/** Points for one query word against one record. 0 means the word is not there. `fuzzy` allows small spelling slips. */
function wordScore(w: string, p: Prepared, fuzzy: boolean, inText = false): number {
  let best = 0
  const tw = p.titleWords
  if (tw.includes(w)) best = 10
  else if (tw.some((x) => x.startsWith(w))) best = 7
  else if (p.title.includes(w)) best = 5
  if (best < 4 && p.descWords.includes(w)) best = Math.max(best, 3)
  else if (best < 2 && p.desc.includes(w)) best = Math.max(best, 2)
  if (best < 1.5 && p.slugWords.some((x) => x === w || x.startsWith(w))) best = Math.max(best, 1.5)
  if (best === 0 && inText) best = 1 // only in the record's text: below everything else
  if (best === 0 && fuzzy) {
    const max = typoAllowance([...w].length)
    if (max > 0) {
      if (tw.some((x) => editDistance(w, x, max) <= max)) best = 4
      else if (p.descWords.some((x) => editDistance(w, x, max) <= max)) best = 1
    }
  }
  return best
}

/** Score of a record for all the words, or 0 when any word is missing. */
function score(ws: string[], whole: string, p: Prepared, fuzzy: boolean, text?: BodyIndex): number {
  let total = 0
  const key = text ? bodyKey(p.row) : null
  for (const w of ws) {
    const s = wordScore(w, p, fuzzy, key !== null && (text?.get(w)?.has(key) ?? false))
    if (s === 0) return 0
    total += s
  }
  if (ws.length > 1 && p.title.includes(whole)) total += 8 // the words together, in order, in the title
  if (p.title === whole) total += 10
  return total
}

export type Ranked = { rows: Row[]; fuzzy: boolean; words: string[] }

/**
 * Records that have every word, best first. When nothing matches exactly, tries again forgiving small
 * spelling slips and says so (`fuzzy`), so the page can tell the visitor. Ties: type order, then title.
 */
export function rank(rows: Row[], q: string, type?: string, now: Date = new Date(), text?: BodyIndex): Ranked {
  const ws = queryWords(q)
  if (ws.length === 0) return { rows: [], fuzzy: false, words: [] }
  const whole = fold(q)
  const pool = (type ? rows.filter((r) => r.type === type) : rows).map(prepareCached)
  const run = (fuzzy: boolean) =>
    pool
      .map((p) => ({ p, s: score(ws, whole, p, fuzzy, text) }))
      .filter((x) => x.s > 0)
      .map((x) => ({ p: x.p, s: x.s - (endedLabel(x.p.row, now) ? ENDED_PENALTY : 0) }))
      .sort((a, b) => b.s - a.s || a.p.row.title.localeCompare(b.p.row.title))
      .map((x) => x.p.row)
  const exact = run(false)
  if (exact.length > 0) return { rows: exact, fuzzy: false, words: ws }
  return { rows: run(true), fuzzy: true, words: ws }
}

export type Part = { text: string; mark: boolean }

/**
 * Splits `text` into parts, marking the stretches that match a query word (in the original spelling).
 * A word marks every place it occurs; with a spelling slip nothing is marked rather than guessed.
 */
export function highlight(source: string, ws: string[]): Part[] {
  if (!source) return []
  const text = source.normalize('NFKC') // the folding map counts positions in this form
  const { folded, map } = foldWithMap(text)
  const marked = new Array<boolean>(text.length).fill(false)
  let any = false
  for (const w of ws) {
    if (!w) continue
    let from = 0
    for (;;) {
      const at = folded.indexOf(w, from)
      if (at === -1) break
      const start = map[at]
      let end = (map[at + w.length - 1] ?? text.length - 1) + 1
      if (end < text.length && (text.charCodeAt(end - 1) & 0xfc00) === 0xd800) end++ // never cut a surrogate pair
      for (let i = start; i < Math.min(end, text.length); i++) marked[i] = true
      any = true
      from = at + Math.max(w.length, 1)
    }
  }
  if (!any) return [{ text, mark: false }]
  const parts: Part[] = []
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1]
    if (last && last.mark === marked[i]) last.text += text[i]
    else parts.push({ text: text[i], mark: marked[i] })
  }
  return parts
}

/** True when some query word is not in the record's title, summary or address: it was found through its text. */
export function foundInText(row: Row, ws: string[]): boolean {
  const p = prepare(row)
  return ws.some((w) => !(p.title.includes(w) || p.desc.includes(w) || p.slugWords.some((x) => x === w || x.startsWith(w))))
}

/**
 * A short stretch of `text` around the first query word it has, cut at word edges, with an ellipsis where it was cut.
 * Null when no word is there. The words are marked by `highlight` when the page shows it.
 */
export function excerpt(text: string, ws: string[], width = 160): string | null {
  const source = text.normalize('NFKC')
  const { folded, map } = foldWithMap(source)
  let at = -1
  for (const w of ws) {
    const i = w ? folded.indexOf(w) : -1
    if (i !== -1 && (at === -1 || i < at)) at = i
  }
  if (at === -1) return null
  const hit = map[at] ?? 0
  let start = Math.max(0, hit - Math.floor(width / 3))
  let end = Math.min(source.length, start + width)
  if (start > 0) {
    const sp = source.indexOf(' ', start)
    if (sp !== -1 && sp < hit) start = sp + 1
  }
  if (end < source.length) {
    const sp = source.lastIndexOf(' ', end)
    if (sp > hit) end = sp
  }
  const body = source.slice(start, end).trim()
  return `${start > 0 ? '… ' : ''}${body}${end < source.length ? ' …' : ''}`
}
