/* Pure merit-aggregate maths. Each part is marks obtained out of marks total; the aggregate is the weighted sum of the percentages. */
import { fold } from '../search/normalize'

import type { MeritPart } from './config'

export type Entry = { obtained: string; total: string }
export type ProblemCode = 'missing' | 'notNumber' | 'tooBig' | 'zeroTotal' | 'overTotal'
export type Problem = { key: string; field: 'obtained' | 'total'; code: ProblemCode }
export type Line = { key: string; label: string; weight: number; percent: number; points: number }
export type MeritResult = { state: 'idle' } | { state: 'problems'; problems: Problem[] } | { state: 'ok'; percent: number; lines: Line[] }

const MAX = 1_000_000

/** A typed number: digits with an optional decimal point (Arabic-Indic and Persian digits accepted). Null when it is not one. */
export function parseMarks(raw: string): number | null {
  const s = fold(raw).replace(/٫/g, '.')
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  return Number(s)
}

const round2 = (x: number) => Math.round((x + Number.EPSILON) * 100) / 100

/** Aggregate for the entries; `idle` while nothing is typed yet, `problems` naming every field that cannot be used, `ok` with the lines. */
export function meritAggregate(parts: MeritPart[], entries: Record<string, Entry>): MeritResult {
  const touched = parts.some((p) => (entries[p.key]?.obtained ?? '').trim() !== '' || (entries[p.key]?.total ?? '').trim() !== '')
  if (!touched) return { state: 'idle' }
  const problems: Problem[] = []
  const lines: Line[] = []
  for (const p of parts) {
    const e = entries[p.key] ?? { obtained: '', total: '' }
    const o = e.obtained.trim() === '' ? 'missing' : parseMarks(e.obtained)
    const t = e.total.trim() === '' ? 'missing' : parseMarks(e.total)
    if (o === 'missing') problems.push({ key: p.key, field: 'obtained', code: 'missing' })
    else if (o === null) problems.push({ key: p.key, field: 'obtained', code: 'notNumber' })
    else if (o > MAX) problems.push({ key: p.key, field: 'obtained', code: 'tooBig' })
    if (t === 'missing') problems.push({ key: p.key, field: 'total', code: 'missing' })
    else if (t === null) problems.push({ key: p.key, field: 'total', code: 'notNumber' })
    else if (t > MAX) problems.push({ key: p.key, field: 'total', code: 'tooBig' })
    else if (t === 0) problems.push({ key: p.key, field: 'total', code: 'zeroTotal' })
    if (typeof o === 'number' && typeof t === 'number' && t > 0 && o <= MAX && t <= MAX) {
      if (o > t) problems.push({ key: p.key, field: 'obtained', code: 'overTotal' })
      else {
        const percent = (o / t) * 100
        lines.push({ key: p.key, label: p.label, weight: p.weight, percent: round2(percent), points: round2((percent * p.weight) / 100) })
      }
    }
  }
  if (problems.length > 0) return { state: 'problems', problems }
  const total = parts.reduce((sum, p) => {
    const e = entries[p.key]
    return sum + ((parseMarks(e.obtained) ?? 0) / (parseMarks(e.total) ?? 1)) * p.weight
  }, 0)
  return { state: 'ok', percent: round2(total), lines }
}
