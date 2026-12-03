/* Pure filtering for the downloads centre. The titles are the university's own words; nothing here adds a fact about a file. */
import { fold, queryWords } from '../search/normalize'

export type DownloadList = { title: string; items: string[]; note?: string; /** Short name for the group button. */ short?: string; /** The university's page this list came from. */ href?: string }
export type FileTag = 'PDF' | 'Word'

/** A file-type tag only when the title itself says so ("(PDF)", "MS Word", "MS-Word"). Never guessed from anything else. */
export function fileTags(title: string): FileTag[] {
  const tags: FileTag[] = []
  if (/\bpdf\b/i.test(title)) tags.push('PDF')
  if (/\bms[\s-]*word\b|\(\s*word\s*\)/i.test(title)) tags.push('Word')
  return tags
}

export type Shown = { index: number; list: DownloadList; items: { title: string; tags: FileTag[] }[]; total: number }

/**
 * The lists as the visitor sees them: a title stays when it holds every word typed (any order, case and Urdu letter variants
 * ignored). `group` is the index of one list, or null for all. Lists with nothing left are dropped.
 */
export function filterDownloads(lists: DownloadList[], query: string, group: number | null): Shown[] {
  const words = queryWords(query)
  return lists.flatMap((list, index) => {
    if (group !== null && group !== index) return []
    const items = list.items
      .filter((t) => {
        const f = fold(t)
        return words.every((w) => f.includes(w))
      })
      .map((title) => ({ title, tags: fileTags(title) }))
    return items.length > 0 ? [{ index, list, items, total: list.items.length }] : []
  })
}

/** How many titles each list would show for this query, ignoring the group choice (for the button counts). */
export function countsFor(lists: DownloadList[], query: string): number[] {
  const words = queryWords(query)
  return lists.map((l) => l.items.filter((t) => words.every((w) => fold(t).includes(w))).length)
}
