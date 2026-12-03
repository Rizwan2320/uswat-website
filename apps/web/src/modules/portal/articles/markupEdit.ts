/**
 * Pure text edits behind the editor's toolbar (FP-28). Each takes the text and the selection and returns the new text and selection, so the
 * behaviour is tested without a browser. They only add or remove markup-v1 markers; the parser decides what they mean.
 */
export type Edit = { text: string; start: number; end: number }

/** Bold (`**`) or italic (`*`): wraps the selection, or unwraps it when it is already wrapped. An empty selection inserts a pair and puts the caret between. */
export function wrap(text: string, start: number, end: number, marker: '**' | '*'): Edit {
  const m = marker.length
  let a = start
  let b = end
  // Markers next to a space are not read as emphasis, so keep spaces outside them.
  while (a < b && /\s/.test(text[a]!)) a++
  while (b > a && /\s/.test(text[b - 1]!)) b--
  if (a === b) {
    const at = start
    return { text: text.slice(0, at) + marker + marker + text.slice(at), start: at + m, end: at + m }
  }
  const before = text.slice(a - m, a)
  const after = text.slice(b, b + m)
  if (a - m >= 0 && before === marker && after === marker && !(marker === '*' && (text[a - m - 1] === '*' || text[b + m] === '*'))) {
    return { text: text.slice(0, a - m) + text.slice(a, b) + text.slice(b + m), start: a - m, end: b - m }
  }
  const inner = text.slice(a, b)
  if (inner.length > 2 * m && inner.startsWith(marker) && inner.endsWith(marker) && !(marker === '*' && (inner.startsWith('**') || inner.endsWith('**')))) {
    return { text: text.slice(0, a) + inner.slice(m, -m) + text.slice(b), start: a, end: b - 2 * m }
  }
  return { text: text.slice(0, a) + marker + inner + marker + text.slice(b), start: a + m, end: b + m }
}

export type LineKind = 'h2' | 'h3' | 'ul' | 'ol' | 'quote'
const ANY_PREFIX = /^(#{2,3} |> ?|[-*] |\d{1,3}[.)] )/
const PREFIX: Record<LineKind, RegExp> = { h2: /^## /, h3: /^### /, ul: /^[-*] /, ol: /^\d{1,3}[.)] /, quote: /^> ?/ }

/** Headings, lists and quotes: toggles the prefix on every line the selection touches. Lines that already have it lose it; otherwise any other block prefix is replaced. */
export function toggleLines(text: string, start: number, end: number, kind: LineKind): Edit {
  const from = text.lastIndexOf('\n', Math.max(0, start) - 1) + 1
  let to = text.indexOf('\n', end)
  if (to === -1) to = text.length
  const lines = text.slice(from, to).split('\n')
  const filled = lines.filter((l) => l.trim() !== '')
  const targets = filled.length === 0 && lines.length === 1 ? lines : filled
  const removing = targets.length > 0 && filled.length > 0 && filled.every((l) => PREFIX[kind].test(l))
  let n = 0
  const out = lines.map((l) => {
    if (l.trim() === '' && !(targets === lines)) return l
    const stripped = l.replace(ANY_PREFIX, '')
    if (removing) return stripped
    n++
    const prefix = kind === 'h2' ? '## ' : kind === 'h3' ? '### ' : kind === 'ul' ? '- ' : kind === 'ol' ? `${n}. ` : '> '
    return prefix + stripped
  })
  const block = out.join('\n')
  const next = text.slice(0, from) + block + text.slice(to)
  if (start === end && lines.length === 1) {
    const delta = block.length - lines[0]!.length
    const caret = Math.max(from, start + delta)
    return { text: next, start: caret, end: caret }
  }
  return { text: next, start: from, end: from + block.length }
}

/** Turns the selection into the label of a link. With nothing selected the address itself is the label. */
export function insertLink(text: string, start: number, end: number, href: string): Edit {
  const label = text.slice(start, end).replace(/[[\]\n]/g, ' ').trim() || href
  const md = `[${label}](${href})`
  return { text: text.slice(0, start) + md + text.slice(end), start: start + 1, end: start + 1 + label.length }
}
