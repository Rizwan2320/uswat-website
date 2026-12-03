/* Pure text folding for search (slice item 5). Nothing here touches the CMS.
   The same folding is applied to the words a visitor types and to the text being searched, so
   Arabic-keyboard Urdu, vowel marks, invisible joiners, digit styles and capitals do not stop a match. */

/** Letters that Arabic keyboards type differently from Urdu text, folded to the Urdu form. */
const LETTER_MAP: Record<string, string> = {
  'ي': 'ی', // Arabic yeh
  'ى': 'ی', // alef maksura
  'ې': 'ی',
  'ێ': 'ی',
  'ك': 'ک', // Arabic kaf
  'ڭ': 'ک',
  'ه': 'ہ', // Arabic heh
  'ة': 'ہ', // teh marbuta
  'ۀ': 'ہ',
  'ھ': 'ہ', // heh doachashmee (kept apart in Urdu spelling, but typed either way)
  'ۃ': 'ہ',
  'ۂ': 'ہ',
  'ۓ': 'ے',
  'أ': 'ا',
  'إ': 'ا',
  'ٱ': 'ا',
}

/** Marks that carry no meaning for finding a word: vowel marks, tatweel, joiners, direction marks. */
const IGNORED = /[ؐ-ًؚ-ٰٟۖ-ۭـ​-‏‪-‮⁦-⁩﻿]/

/** Arabic-Indic (U+0660..) and extended Persian (U+06F0..) digits to 0-9. */
function digit(ch: string): string | null {
  const c = ch.codePointAt(0) ?? 0
  if (c >= 0x0660 && c <= 0x0669) return String(c - 0x0660)
  if (c >= 0x06f0 && c <= 0x06f9) return String(c - 0x06f0)
  return null
}

/** Folds one character to zero or more characters. */
function foldChar(ch: string): string {
  if (IGNORED.test(ch)) return ''
  const d = digit(ch)
  if (d !== null) return d
  const m = LETTER_MAP[ch]
  if (m) return m
  return ch.toLowerCase()
}

/**
 * Folded text plus, for every folded character, the index in the original text it came from.
 * The map lets the page mark the matched words in the original spelling.
 */
export function foldWithMap(text: string): { folded: string; map: number[] } {
  let folded = ''
  const map: number[] = []
  let i = 0
  for (const ch of text.normalize('NFKC')) {
    const out = foldChar(ch)
    for (const o of out) {
      folded += o
      map.push(i)
    }
    i += ch.length
  }
  return { folded, map }
}

/** Folded text. Whitespace runs become one space and the ends are trimmed. */
export function fold(text: string): string {
  return foldWithMap(text).folded.replace(/\s+/g, ' ').trim()
}

/** Separators between words: whitespace and common punctuation (Latin and Arabic script). */
const SPLIT = /[\s\-_/\\.,;:!?()[\]{}"'“”‘’«»،؛؟۔|&+*=<>@#%^~`]+/u

/** Folded words of a text, no empty strings. */
export function words(text: string): string[] {
  return fold(text).split(SPLIT).filter(Boolean)
}

/** Distinct folded words of a visitor's query, at most 8 (more is noise and costs time). */
export function queryWords(q: string): string[] {
  return [...new Set(words(q))].slice(0, 8)
}

/**
 * Edit distance between two words (insert, delete, change, swap of neighbours), giving up above `max`.
 * Returns max + 1 when it is more than `max`.
 */
export function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0
  if (Math.abs(a.length - b.length) > max) return max + 1
  const al = [...a]
  const bl = [...b]
  const n = al.length
  const m = bl.length
  let prev2: number[] = []
  let prev = Array.from({ length: m + 1 }, (_, j) => j)
  for (let i = 1; i <= n; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= m; j++) {
      const cost = al[i - 1] === bl[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && al[i - 1] === bl[j - 2] && al[i - 2] === bl[j - 1]) v = Math.min(v, prev2[j - 2] + 1)
      cur[j] = v
      if (v < rowMin) rowMin = v
    }
    if (rowMin > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[m] > max ? max + 1 : prev[m]
}

/** How many spelling slips are forgiven in a word of this length: none for short words. */
export const typoAllowance = (len: number): number => (len >= 8 ? 2 : len >= 4 ? 1 : 0)
