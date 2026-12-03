/**
 * What a valid answer sheet is (FP-30). Pure. Every person shown must be answered exactly once, nobody else may appear,
 * and "ask the Registrar to look" needs a reason. The head's own row is never in the list, so it can never be answered.
 */
import { NOTE_MAX, type Answer } from './types'

export type Checked = { ok: true; answers: Answer[] } | { ok: false; error: 'invalid' | 'incomplete' | 'unknown' | 'duplicate' | 'note' }

const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u2028\u2029]/

/** `expected` is the ids of the people the head was shown. The sheet must match them one for one. */
export function checkAnswers(input: unknown, expected: readonly string[]): Checked {
  if (!Array.isArray(input) || input.length > 500) return { ok: false, error: 'invalid' }
  const answers: Answer[] = []
  const seen = new Set<string>()
  for (const raw of input) {
    if (typeof raw !== 'object' || raw === null) return { ok: false, error: 'invalid' }
    const o = raw as Record<string, unknown>
    if (typeof o.subjectId !== 'string' || (o.decision !== 'keep' && o.decision !== 'flag')) return { ok: false, error: 'invalid' }
    if (seen.has(o.subjectId)) return { ok: false, error: 'duplicate' }
    seen.add(o.subjectId)
    let note: string | null = null
    if (o.decision === 'flag') {
      if (typeof o.note !== 'string') return { ok: false, error: 'note' }
      note = o.note.normalize('NFC').trim()
      if (note.length < 1 || note.length > NOTE_MAX || CONTROL.test(note)) return { ok: false, error: 'note' }
    } else if (o.note !== undefined && o.note !== null && o.note !== '') {
      return { ok: false, error: 'invalid' }
    }
    answers.push({ subjectId: o.subjectId, decision: o.decision, note })
  }
  const want = new Set(expected)
  for (const a of answers) if (!want.has(a.subjectId)) return { ok: false, error: 'unknown' }
  if (answers.length !== want.size) return { ok: false, error: 'incomplete' }
  return { ok: true, answers }
}
