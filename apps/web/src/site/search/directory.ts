/* "Quick links": the site's main sections, found by their menu name. Many of these pages are written in code,
   not in the CMS, so the CMS index cannot find them. Labels and addresses come from the site menu (content/nav.ts);
   the Urdu name is the one the site already has for that label (content/i18n.ts), nothing new is made up here. */
import { nav } from '../content/nav'
import { ur } from '../content/i18n'

import { fold, queryWords, words } from './normalize'

export type QuickLink = { label: string; href: string; external: boolean; ur: string | null }

/** Every menu entry once, by address. The top-level entry keeps its own address (a group may share one with a child). */
export function quickLinks(): QuickLink[] {
  const seen = new Set<string>()
  const out: QuickLink[] = []
  const add = (label: string, href: string, external?: boolean) => {
    if (href === '/' || seen.has(href)) return
    seen.add(href)
    out.push({ label, href, external: !!external, ur: ur[label] ?? null })
  }
  for (const item of nav) {
    add(item.label, item.href, item.external)
    for (const c of item.children ?? []) add(c.label, c.href, c.external)
  }
  return out
}

const ALL = quickLinks()

/** Does this query word begin a word of the name, or sit inside a longer name (3+ letters)? */
const hits = (w: string, nameWords: string[], name: string) =>
  nameWords.some((x) => x.startsWith(w)) || ([...w].length >= 3 && name.includes(w))

/** Menu entries whose English or Urdu name has every word of the query (in the same name), shortest names first, at most `limit`. */
export function findQuickLinks(q: string, limit = 5, list: QuickLink[] = ALL): QuickLink[] {
  const ws = queryWords(q)
  if (ws.length === 0) return []
  return list
    .filter((l) => {
      const names = [l.label, ...(l.ur ? [l.ur] : [])].map((n) => ({ f: fold(n), w: words(n) }))
      return names.some((n) => ws.every((w) => hits(w, n.w, n.f)))
    })
    .sort((a, b) => a.label.length - b.label.length)
    .slice(0, limit)
}
