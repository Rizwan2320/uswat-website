/**
 * "What changed" between two versions of an article (FP-28, ADR-0033). Pure and total: it works on plain text taken from the block
 * tree, never on markup, and it has size caps so a very long or hostile article cannot make the server spend long.
 *
 * Blocks are compared first (the longest run of identical blocks is kept), then a block that was edited is compared word by word.
 * Past a cap the block is shown as removed and added, which is always correct, only less detailed. Time and memory are bounded by the caps
 * in `DIFF_LIMITS` (the longest word comparison is about 2,000 by 2,000 words).
 */
import { inlineText, type Block } from './markup'

export const DIFF_LIMITS = { blocks: 400, words: 1000, pairing: 300, gap: 24 } as const

export type Seg = { k: 'same' | 'add' | 'del'; t: string }
/** One line of the comparison: a block that is unchanged, added, removed, or edited (with its words compared). */
export type BlockChange =
  | { k: 'same'; type: Block['type']; text: string }
  | { k: 'add' | 'del'; type: Block['type']; text: string }
  | { k: 'mod'; type: Block['type']; segs: Seg[] }

/** The text of a block as the reader sees it; list items are on their own lines so a changed item shows as one change. */
export function diffText(b: Block): string {
  if ('items' in b) return b.items.map((it, i) => `${b.type === 'ol' ? `${i + 1}.` : '•'} ${inlineText(it)}`).join('\n')
  return inlineText(b.c)
}

/** Longest common subsequence of two arrays of keys, as matching index pairs. Memory is n*m 16-bit cells, so callers cap n and m. */
function lcs(a: readonly string[], b: readonly string[]): [number, number][] {
  const n = a.length
  const m = b.length
  const w = m + 1
  const t = new Uint16Array((n + 1) * w)
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      t[i * w + j] = a[i] === b[j] ? t[(i + 1) * w + j + 1]! + 1 : Math.max(t[(i + 1) * w + j]!, t[i * w + j + 1]!)
    }
  }
  const out: [number, number][] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      out.push([i, j])
      i++
      j++
    } else if (t[(i + 1) * w + j]! >= t[i * w + j + 1]!) i++
    else j++
  }
  return out
}

const tokens = (s: string): string[] => s.split(/(\s+)/).filter((x) => x !== '')

function merge(segs: Seg[]): Seg[] {
  const out: Seg[] = []
  for (const s of segs) {
    if (s.t === '') continue
    const last = out[out.length - 1]
    if (last && last.k === s.k) last.t += s.t
    else out.push({ ...s })
  }
  return out
}

/** Word by word. A replaced word shows as the old word removed, then the new word added. */
export function diffWords(a: string, b: string): Seg[] {
  if (a === b) return a === '' ? [] : [{ k: 'same', t: a }]
  const ta = tokens(a)
  const tb = tokens(b)
  if (ta.length > DIFF_LIMITS.words * 2 || tb.length > DIFF_LIMITS.words * 2) return merge([{ k: 'del', t: a }, { k: 'add', t: b }])
  const pairs = lcs(ta, tb)
  const segs: Seg[] = []
  let i = 0
  let j = 0
  for (const [pi, pj] of pairs) {
    if (i < pi) segs.push({ k: 'del', t: ta.slice(i, pi).join('') })
    if (j < pj) segs.push({ k: 'add', t: tb.slice(j, pj).join('') })
    segs.push({ k: 'same', t: ta[pi]! })
    i = pi + 1
    j = pj + 1
  }
  if (i < ta.length) segs.push({ k: 'del', t: ta.slice(i).join('') })
  if (j < tb.length) segs.push({ k: 'add', t: tb.slice(j).join('') })
  return merge(segs)
}

/** How alike two blocks are, 0 to 1 (shared words over the longer one). An edited paragraph is paired with its old self only above 0.4. */
function likeness(a: string, b: string): number {
  const wa = a.split(/\s+/).filter(Boolean)
  const wb = b.split(/\s+/).filter(Boolean)
  if (wa.length === 0 || wb.length === 0) return 0
  if (wa.length > DIFF_LIMITS.pairing || wb.length > DIFF_LIMITS.pairing) return 0
  return lcs(wa, wb).length / Math.max(wa.length, wb.length)
}

const key = (b: Block) => `${b.type}\u0000${diffText(b)}`

/** The blocks of `before` against the blocks of `after`, in reading order of `after` with removed blocks where they used to be. */
export function diffBlocks(before: Block[], after: Block[]): BlockChange[] {
  if (before.length > DIFF_LIMITS.blocks || after.length > DIFF_LIMITS.blocks) {
    return [...before.map((b): BlockChange => ({ k: 'del', type: b.type, text: diffText(b) })), ...after.map((b): BlockChange => ({ k: 'add', type: b.type, text: diffText(b) }))]
  }
  const pairs = lcs(before.map(key), after.map(key))
  const out: BlockChange[] = []
  let i = 0
  let j = 0
  const gap = (ei: number, ej: number) => {
    const dels = before.slice(i, ei)
    const adds = after.slice(j, ej)
    // Pair the n-th removed block with the n-th added block when they are alike enough to read as an edit.
    const used = new Set<number>()
    const paired = new Map<number, number>()
    // A big gap (many blocks changed at once) is shown as removed and added; pairing every block with every other would be slow.
    for (let x = 0; x < dels.length && dels.length <= DIFF_LIMITS.gap && adds.length <= DIFF_LIMITS.gap; x++) {
      let best = -1
      let score = 0.4
      for (let y = 0; y < adds.length; y++) {
        if (used.has(y)) continue
        const l = likeness(diffText(dels[x]!), diffText(adds[y]!))
        if (l > score) { score = l; best = y }
      }
      if (best >= 0) { used.add(best); paired.set(x, best) }
    }
    // Keep reading order: emit by position, edits where the added block stands.
    const editFor = new Map<number, number>()
    for (const [x, y] of paired) editFor.set(y, x)
    const emittedDel = new Set<number>()
    for (let y = 0; y < adds.length; y++) {
      const x = editFor.get(y)
      if (x !== undefined) {
        for (let d = 0; d < x; d++) if (!paired.has(d) && !emittedDel.has(d)) { emittedDel.add(d); out.push({ k: 'del', type: dels[d]!.type, text: diffText(dels[d]!) }) }
        emittedDel.add(x)
        out.push({ k: 'mod', type: adds[y]!.type, segs: diffWords(diffText(dels[x]!), diffText(adds[y]!)) })
      } else {
        out.push({ k: 'add', type: adds[y]!.type, text: diffText(adds[y]!) })
      }
    }
    for (let d = 0; d < dels.length; d++) if (!emittedDel.has(d)) out.push({ k: 'del', type: dels[d]!.type, text: diffText(dels[d]!) })
  }
  for (const [pi, pj] of pairs) {
    gap(pi, pj)
    out.push({ k: 'same', type: after[pj]!.type, text: diffText(after[pj]!) })
    i = pi + 1
    j = pj + 1
  }
  gap(before.length, after.length)
  return out
}

/** Whether anything differs at all. */
export const hasChanges = (c: BlockChange[]): boolean => c.some((x) => x.k !== 'same')

export type FieldChange = { field: 'title' | 'summary' | 'topic'; before: string; after: string }

/** The small fields: only those that differ. Topics are compared by value; the page turns them into labels. */
export function diffFields(before: { title: string; summary: string; topic: string | null }, after: { title: string; summary: string; topic: string | null }): FieldChange[] {
  const out: FieldChange[] = []
  if (before.title !== after.title) out.push({ field: 'title', before: before.title, after: after.title })
  if (before.summary !== after.summary) out.push({ field: 'summary', before: before.summary, after: after.summary })
  if ((before.topic ?? '') !== (after.topic ?? '')) out.push({ field: 'topic', before: before.topic ?? '', after: after.topic ?? '' })
  return out
}
