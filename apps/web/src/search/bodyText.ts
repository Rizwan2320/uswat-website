/**
 * The words inside a published record, for search (docs/briefs/search-body-text.md, ADR-0037).
 * Pure: nothing here opens the CMS, so unit tests need no database. Only fields the public page already shows are read
 * (excerpt, body, text blocks, attachment labels, event venue, the summary and blocks of a faculty article). Nothing from governance, contacts or internal notes.
 * The folding is the one the visitor's query gets (`site/search/normalize.ts`, a pure file).
 */
import { fold } from '../site/search/normalize'

/** Characters kept per language. A long page is cut here; the rest is simply not searchable. */
export const BODY_MAX = 20_000

type Node = { type?: unknown; text?: unknown; children?: unknown; root?: unknown }

/** Nodes after which a word ends: text from two paragraphs must not run together. */
const BLOCK = new Set(['root', 'paragraph', 'heading', 'quote', 'list', 'listitem', 'table', 'tablerow', 'tablecell'])
/** Nodes that carry no running text of their own (blocks hold admin-defined data; uploads and relationships hold ids). */
const SKIP = new Set(['block', 'inlineBlock', 'upload', 'relationship'])

/** The plain text of a Lexical rich-text value ({ root: { children: [...] } }); '' for anything else. */
export function lexicalText(value: unknown): string {
  const out: string[] = []
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const n = node as Node
    const type = typeof n.type === 'string' ? n.type : ''
    if (SKIP.has(type)) return
    if (type === 'text' && typeof n.text === 'string') out.push(n.text)
    else if (type === 'linebreak' || type === 'tab') out.push(' ')
    if (Array.isArray(n.children)) for (const c of n.children) walk(c)
    if (BLOCK.has(type)) out.push(' ')
  }
  const root = (value as Node | null | undefined)?.root
  walk(root ?? value)
  return out.join('').replace(/\s+/g, ' ').trim()
}

/** The plain text of a faculty article's block tree (markup-v1: blocks with `c` inline nodes or `items` lists of them). Tolerant: anything unexpected adds nothing. */
export function blocksText(value: unknown): string {
  const out: string[] = []
  const inline = (nodes: unknown): void => {
    if (!Array.isArray(nodes)) return
    for (const n of nodes) {
      if (!n || typeof n !== 'object') continue
      const node = n as { t?: unknown; v?: unknown; c?: unknown }
      if (node.t === 'text' || node.t === 'link') {
        if (typeof node.v === 'string') out.push(node.v)
      } else inline(node.c)
    }
  }
  if (!Array.isArray(value)) return ''
  for (const b of value) {
    if (!b || typeof b !== 'object') continue
    const block = b as { c?: unknown; items?: unknown }
    inline(block.c)
    if (Array.isArray(block.items)) for (const item of block.items) (inline(item), out.push(' '))
    out.push(' ')
  }
  return out.join('').replace(/\s+/g, ' ').trim()
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

/**
 * The text of one record in one language, by collection. An unknown collection gives ''.
 * News: excerpt, content. Notices, events, jobs, tenders: excerpt, body (events also the venue). Pages: text of the
 * `content` and `cta` blocks. Attachment labels everywhere they exist (the public page lists them).
 */
export function recordText(collection: string, doc: unknown): string {
  const d = rec(doc)
  const parts: string[] = []
  const attachments = () => list(d.attachments).forEach((a) => parts.push(str(rec(a).label)))
  switch (collection) {
    case 'posts':
      parts.push(str(d.excerpt), lexicalText(d.content))
      attachments()
      break
    case 'notices':
    case 'events':
    case 'jobs':
    case 'tenders':
      parts.push(str(d.excerpt), lexicalText(d.body))
      if (collection === 'events') parts.push(str(d.venue))
      attachments()
      break
    case 'articles':
      // A faculty article (ADR-0039): the summary and the checked blocks, which are what its page shows. Never `body`, the author's raw markup.
      parts.push(str(d.summary), blocksText(d.blocks))
      break
    case 'pages':
      for (const b of list(d.layout)) {
        const block = rec(b)
        if (block.blockType === 'content') for (const c of list(block.columns)) parts.push(lexicalText(rec(c).richText))
        else if (block.blockType === 'cta') parts.push(lexicalText(block.richText))
      }
      break
    default:
      return ''
  }
  return parts.map((p) => p.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ').slice(0, BODY_MAX)
}

export type BodyFields = { bodyText: string; bodyFolded: string }

/** The two stored fields from the record's text in each language (English first). Empty languages are left out, and a text that a field shared by both languages repeats is kept once. */
export function bodyFields(perLanguage: string[]): BodyFields {
  const bodyText = [...new Set(perLanguage.map((t) => t.trim()).filter(Boolean))].join(' ')
  return { bodyText, bodyFolded: fold(bodyText) }
}
