/**
 * markup-v1 (FP-28, ADR-0033): the small Markdown subset faculty write articles in, and the typed block tree it becomes.
 * Pure and total: `parseMarkup` never throws and can only produce the block and inline types below, so whatever renders the tree
 * (the portal preview, the public site) never sees HTML. `validateBlocks` is the allow-list a receiver runs on a tree it was sent.
 *
 * Supported: paragraphs, `##` and `###` headings, `**bold**`, `*italic*` or `_italic_`, `[text](https://link)`, `- ` and `1. ` lists, `> ` quotes.
 * Everything else, raw HTML included, stays plain text. A backslash escapes the next marker character.
 */

export type Inline =
  | { t: 'text'; v: string }
  | { t: 'strong'; c: Inline[] }
  | { t: 'em'; c: Inline[] }
  | { t: 'link'; href: string; v: string }

export type Block =
  | { type: 'p' | 'h2' | 'h3' | 'quote'; c: Inline[] }
  | { type: 'ul' | 'ol'; items: Inline[][] }

export const MARKUP_LIMITS = {
  blocks: 1000,
  listItems: 500,
  inlineDepth: 2,
  /** How far ahead an emphasis marker looks for its partner; keeps a run of `*` from costing quadratic time. */
  window: 2000,
  href: 500,
  linkText: 200,
  text: 20000,
  nodes: 20000,
} as const

const ESCAPABLE = new Set(['\\', '*', '_', '[', ']', '(', ')', '#', '>', '-', '`', '.'])
const WORD_CHAR = /[\p{L}\p{N}]/u
const SPACE = /\s/

/** http and https only, no credentials, no spaces or quotes, a real host. Anything else is not a link. */
export function isSafeHref(href: string): boolean {
  if (href.length === 0 || href.length > MARKUP_LIMITS.href) return false
  if (!/^https?:\/\/[^\s<>"'`\\]+$/i.test(href)) return false
  try {
    const u = new URL(href)
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.username === '' && u.password === '' && u.hostname.length > 0
  } catch {
    return false
  }
}

function pushText(out: Inline[], v: string) {
  if (v === '') return
  const last = out[out.length - 1]
  if (last && last.t === 'text') last.v += v
  else out.push({ t: 'text', v })
}

const LINK = /^\[([^[\]\n]{1,200})\]\(([^\s()]{1,500})\)/

export function parseInline(s: string, depth = 0): Inline[] {
  const out: Inline[] = []
  let i = 0
  while (i < s.length) {
    const ch = s[i]!
    if (ch === '\\' && i + 1 < s.length && ESCAPABLE.has(s[i + 1]!)) {
      pushText(out, s[i + 1]!)
      i += 2
      continue
    }
    if (ch === '[') {
      const m = LINK.exec(s.slice(i, i + MARKUP_LIMITS.linkText + MARKUP_LIMITS.href + 8))
      if (m && isSafeHref(m[2]!)) {
        const text = m[1]!.trim()
        if (text !== '') {
          out.push({ t: 'link', href: m[2]!, v: text })
          i += m[0].length
          continue
        }
      }
      pushText(out, ch)
      i += 1
      continue
    }
    if ((ch === '*' || ch === '_') && depth < MARKUP_LIMITS.inlineDepth) {
      const double = s[i + 1] === ch && ch === '*'
      const open = double ? 2 : 1
      const before = i > 0 ? s[i - 1]! : ''
      const intraword = ch === '_' && before !== '' && WORD_CHAR.test(before)
      const first = s[i + open]
      if (!intraword && first !== undefined && !SPACE.test(first) && first !== ch) {
        const end = Math.min(s.length, i + open + MARKUP_LIMITS.window)
        let j = i + open + 1
        let found = -1
        for (; j < end; j++) {
          if (s[j] === '\\') {
            j++
            continue
          }
          if (double) {
            if (s[j] === '*' && s[j + 1] === '*' && !SPACE.test(s[j - 1]!)) {
              found = j
              break
            }
          } else if (s[j] === ch && s[j + 1] !== ch && s[j - 1] !== ch && !SPACE.test(s[j - 1]!)) {
            if (ch === '_' && s[j + 1] !== undefined && WORD_CHAR.test(s[j + 1]!)) continue
            found = j
            break
          }
        }
        if (found > i + open) {
          const inner = parseInline(s.slice(i + open, found), depth + 1)
          if (inner.length > 0) {
            out.push({ t: double ? 'strong' : 'em', c: inner })
            i = found + open
            continue
          }
        }
      }
    }
    pushText(out, ch)
    i += 1
  }
  return out
}

const HEADING = /^(#{2,3})[ \t]+(\S.*)$/
const QUOTE = /^>[ \t]?(.*)$/
const BULLET = /^[-*][ \t]+(\S.*)$/
const NUMBER = /^\d{1,3}[.)][ \t]+(\S.*)$/

export type Parsed = { blocks: Block[]; truncated: boolean }

export function parseMarkupDetailed(src: string): Parsed {
  const lines = src.replace(/\r\n?/g, '\n').split('\n')
  const blocks: Block[] = []
  let truncated = false
  let para: string[] = []
  let quote: string[] = []
  let list: { kind: 'ul' | 'ol'; items: string[] } | null = null

  const add = (b: Block) => {
    if (blocks.length >= MARKUP_LIMITS.blocks) truncated = true
    else blocks.push(b)
  }
  const flush = () => {
    if (para.length) add({ type: 'p', c: parseInline(para.join(' ')) })
    if (quote.length) add({ type: 'quote', c: parseInline(quote.join(' ')) })
    if (list) {
      if (list.items.length > MARKUP_LIMITS.listItems) truncated = true
      add({ type: list.kind, items: list.items.slice(0, MARKUP_LIMITS.listItems).map((t) => parseInline(t)) })
    }
    para = []
    quote = []
    list = null
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (line === '') {
      flush()
      continue
    }
    const h = HEADING.exec(line)
    if (h) {
      flush()
      add({ type: h[1]!.length === 2 ? 'h2' : 'h3', c: parseInline(h[2]!.trim()) })
      continue
    }
    const q = QUOTE.exec(line)
    if (q) {
      if (para.length || list) flush()
      quote.push(q[1]!.trim())
      continue
    }
    const b = BULLET.exec(line)
    const n = b ? null : NUMBER.exec(line)
    if (b || n) {
      const kind = b ? 'ul' : 'ol'
      if (para.length || quote.length || (list && list.kind !== kind)) flush()
      if (!list) list = { kind, items: [] }
      list.items.push((b ?? n)![1]!.trim())
      continue
    }
    if (quote.length || list) flush()
    para.push(line)
  }
  flush()
  return { blocks, truncated }
}

export const parseMarkup = (src: string): Block[] => parseMarkupDetailed(src).blocks

// ---- reading the tree

export function inlineText(nodes: Inline[]): string {
  let s = ''
  for (const n of nodes) s += n.t === 'text' ? n.v : n.t === 'link' ? n.v : inlineText(n.c)
  return s
}

export function blockText(b: Block): string {
  return 'items' in b ? b.items.map(inlineText).join(' ') : inlineText(b.c)
}

export const blocksPlainText = (blocks: Block[]): string => blocks.map(blockText).join('\n\n')

export function countWords(blocks: Block[]): number {
  const text = blocks.map(blockText).join(' ').trim()
  return text === '' ? 0 : text.split(/\s+/).length
}

/** 200 words a minute, at least one minute. */
export const readingMinutes = (words: number): number => Math.max(1, Math.ceil(words / 200))

export type OutlineItem = { level: 2 | 3; text: string; index: number }
export function outline(blocks: Block[]): OutlineItem[] {
  const out: OutlineItem[] = []
  blocks.forEach((b, index) => {
    if ('c' in b && (b.type === 'h2' || b.type === 'h3')) out.push({ level: b.type === 'h2' ? 2 : 3, text: inlineText(b.c), index })
  })
  return out
}

export function linksIn(blocks: Block[]): string[] {
  const out: string[] = []
  const walk = (nodes: Inline[]) => {
    for (const n of nodes) {
      if (n.t === 'link') out.push(n.href)
      else if (n.t !== 'text') walk(n.c)
    }
  }
  for (const b of blocks) {
    if ('items' in b) b.items.forEach(walk)
    else walk(b.c)
  }
  return out
}

// ---- the allow-list a receiver runs on a tree it was sent

const CONTROL = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F‪-‮⁦-⁩]/
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const onlyKeys = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).length === keys.length && keys.every((k) => k in o)

export function validateBlocks(raw: unknown): Block[] | null {
  if (!Array.isArray(raw) || raw.length > MARKUP_LIMITS.blocks) return null
  let nodes = 0
  const inline = (v: unknown, depth: number): Inline[] | null => {
    if (!Array.isArray(v) || v.length > MARKUP_LIMITS.nodes) return null
    const out: Inline[] = []
    for (const n of v) {
      if (!isObj(n) || typeof n.t !== 'string') return null
      if (++nodes > MARKUP_LIMITS.nodes) return null
      if (n.t === 'text') {
        if (!onlyKeys(n, ['t', 'v']) || typeof n.v !== 'string' || n.v === '' || n.v.length > MARKUP_LIMITS.text || CONTROL.test(n.v)) return null
        out.push({ t: 'text', v: n.v })
      } else if (n.t === 'link') {
        if (!onlyKeys(n, ['t', 'href', 'v']) || typeof n.href !== 'string' || typeof n.v !== 'string') return null
        if (!isSafeHref(n.href) || n.v === '' || n.v.length > MARKUP_LIMITS.linkText || CONTROL.test(n.v)) return null
        out.push({ t: 'link', href: n.href, v: n.v })
      } else if (n.t === 'strong' || n.t === 'em') {
        if (!onlyKeys(n, ['t', 'c']) || depth >= MARKUP_LIMITS.inlineDepth) return null
        const c = inline(n.c, depth + 1)
        if (!c || c.length === 0) return null
        out.push({ t: n.t, c })
      } else return null
    }
    return out
  }
  const blocks: Block[] = []
  for (const b of raw) {
    if (!isObj(b) || typeof b.type !== 'string') return null
    if (b.type === 'p' || b.type === 'h2' || b.type === 'h3' || b.type === 'quote') {
      if (!onlyKeys(b, ['type', 'c'])) return null
      const c = inline(b.c, 0)
      if (!c) return null
      blocks.push({ type: b.type, c })
    } else if (b.type === 'ul' || b.type === 'ol') {
      if (!onlyKeys(b, ['type', 'items']) || !Array.isArray(b.items) || b.items.length === 0 || b.items.length > MARKUP_LIMITS.listItems) return null
      const items: Inline[][] = []
      for (const it of b.items) {
        const c = inline(it, 0)
        if (!c) return null
        items.push(c)
      }
      blocks.push({ type: b.type, items })
    } else return null
  }
  return blocks
}
