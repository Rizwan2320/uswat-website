/* Pure matching and ranking for site search. Works on rows already read from the CMS, so unit tests need no database. */
import { editDistance, fold, foldWithMap, queryWords, typoAllowance, words } from './normalize'

/** One searchable published record, as kept in the cached index. */
export type Row = {
  id: number | string
  type: string // collection slug: pages, posts, notices, events, jobs, tenders
  href: string
  title: string
  description: string | null
  slug: string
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

/** Points for one query word against one record. 0 means the word is not there. `fuzzy` allows small spelling slips. */
function wordScore(w: string, p: Prepared, fuzzy: boolean): number {
  let best = 0
  const tw = p.titleWords
  if (tw.includes(w)) best = 10
  else if (tw.some((x) => x.startsWith(w))) best = 7
  else if (p.title.includes(w)) best = 5
  if (best < 4 && p.descWords.includes(w)) best = Math.max(best, 3)
  else if (best < 2 && p.desc.includes(w)) best = Math.max(best, 2)
  if (best < 1.5 && p.slugWords.some((x) => x === w || x.startsWith(w))) best = Math.max(best, 1.5)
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
function score(ws: string[], whole: string, p: Prepared, fuzzy: boolean): number {
  let total = 0
  for (const w of ws) {
    const s = wordScore(w, p, fuzzy)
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
export function rank(rows: Row[], q: string, type?: string): Ranked {
  const ws = queryWords(q)
  if (ws.length === 0) return { rows: [], fuzzy: false, words: [] }
  const whole = fold(q)
  const pool = (type ? rows.filter((r) => r.type === type) : rows).map(prepare)
  const run = (fuzzy: boolean) =>
    pool
      .map((p) => ({ p, s: score(ws, whole, p, fuzzy) }))
      .filter((x) => x.s > 0)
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
