/**
 * Editable numbers for the admission calculators (docs/briefs/calculators-editable.md, prediction CALC-ED-a).
 * The repo holds no real merit formula and no real fee schedule, and the plan forbids invented facts, so the numbers are
 * typed in Admin and an "official" switch only counts with a source address and a date. Without them the site keeps the
 * Sample label. Pure module: the admin's save hook and the site share these rules and they are tested without a database.
 * Who may publish is the same as for the admissions contact (`mayPublishHome`).
 */

export const CALC_LIMITS = { parts: 8, rows: 30, label: 80, name: 120, semesters: 20, amount: 10_000_000, source: 300 } as const

export type Provenance = { verified: boolean; source?: string; verifiedAt?: string }
export type MeritPart = { key: string; label: string; /** Share of the aggregate, in percent. The shares add up to 100. */ weight: number }
export type FeeRow = { id: string; name: string; /** Semesters in the programme. */ semesters: number; /** One-time, charged in the first semester (Rs). */ admission: number; /** Per semester (Rs). */ tuition: number; /** Other per-semester charges (Rs). */ other: number }

/** The global as Payload stores it (every value may be missing or null: a draft can be half filled). */
export type CalculatorsData = {
  meritVerified?: boolean | null
  meritSource?: string | null
  meritVerifiedAt?: string | null
  meritParts?: Array<{ label?: string | null; weight?: number | null } | null> | null
  feesVerified?: boolean | null
  feesSource?: string | null
  feesVerifiedAt?: string | null
  feeRows?: Array<{ name?: string | null; semesters?: number | null; admission?: number | null; tuition?: number | null; other?: number | null } | null> | null
}

export type CalcProblemCode =
  | 'MERIT_PART_INVALID'
  | 'MERIT_WEIGHTS'
  | 'MERIT_OFFICIAL_EMPTY'
  | 'MERIT_SOURCE'
  | 'MERIT_DATE'
  | 'FEES_ROW_INVALID'
  | 'FEES_OFFICIAL_EMPTY'
  | 'FEES_SOURCE'
  | 'FEES_DATE'
export interface CalcProblem {
  code: CalcProblemCode
  message: string
}

const filled = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isHttps = (v: unknown): boolean => typeof v === 'string' && /^https:\/\/\S+$/.test(v.trim())
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max

/** The day (YYYY-MM-DD) of a stored date, or null when it is not a usable date. */
export function dayOf(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null
  const t = Date.parse(raw)
  if (Number.isNaN(t)) return null
  return new Date(t).toISOString().slice(0, 10)
}

const SUM_TOLERANCE = 1e-6
export const weightsTotal = (parts: ReadonlyArray<{ weight?: number | null } | null>): number =>
  parts.reduce((sum, p) => sum + (typeof p?.weight === 'number' && Number.isFinite(p.weight) ? p.weight : 0), 0)

/** Problems with the merit parts alone (not the provenance). Empty list when there are no parts: that means "use the Sample values". */
export function meritPartProblems(parts: CalculatorsData['meritParts']): CalcProblem[] {
  const list = (parts ?? []).filter((p) => p !== null && p !== undefined)
  if (list.length === 0) return []
  if (list.length > CALC_LIMITS.parts)
    return [{ code: 'MERIT_PART_INVALID', message: `The merit formula has more than ${CALC_LIMITS.parts} parts.` }]
  const out: CalcProblem[] = []
  list.forEach((p, i) => {
    const label = p?.label
    const w = p?.weight
    if (!filled(label) || label.trim().length > CALC_LIMITS.label)
      out.push({ code: 'MERIT_PART_INVALID', message: `Merit part ${i + 1} needs a name of up to ${CALC_LIMITS.label} letters.` })
    if (typeof w !== 'number' || !Number.isFinite(w) || w <= 0 || w > 100)
      out.push({ code: 'MERIT_PART_INVALID', message: `Merit part ${i + 1} needs a share between 0 and 100 percent.` })
  })
  if (out.length === 0 && Math.abs(weightsTotal(list) - 100) > SUM_TOLERANCE)
    out.push({ code: 'MERIT_WEIGHTS', message: `The shares of the merit parts add up to ${Number(weightsTotal(list).toFixed(4))}, not 100.` })
  return out
}

/** Problems with the fee rows alone. Empty list when there are no rows. */
export function feeRowProblems(rows: CalculatorsData['feeRows']): CalcProblem[] {
  const list = (rows ?? []).filter((r) => r !== null && r !== undefined)
  if (list.length === 0) return []
  if (list.length > CALC_LIMITS.rows) return [{ code: 'FEES_ROW_INVALID', message: `The fee schedule has more than ${CALC_LIMITS.rows} programmes.` }]
  const out: CalcProblem[] = []
  list.forEach((r, i) => {
    if (!filled(r?.name) || r.name.trim().length > CALC_LIMITS.name)
      out.push({ code: 'FEES_ROW_INVALID', message: `Fee row ${i + 1} needs a programme name of up to ${CALC_LIMITS.name} letters.` })
    if (!isInt(r?.semesters, 1, CALC_LIMITS.semesters))
      out.push({ code: 'FEES_ROW_INVALID', message: `Fee row ${i + 1} needs a whole number of semesters from 1 to ${CALC_LIMITS.semesters}.` })
    for (const [k, label] of [['admission', 'admission fee'], ['tuition', 'tuition'], ['other', 'other charges']] as const)
      if (!isInt(r?.[k], 0, CALC_LIMITS.amount))
        out.push({ code: 'FEES_ROW_INVALID', message: `Fee row ${i + 1}: the ${label} must be a whole number of rupees from 0 to ${CALC_LIMITS.amount.toLocaleString('en-US')}.` })
  })
  return out
}

function provenanceProblems(
  which: 'merit' | 'fees',
  verified: unknown,
  source: unknown,
  at: unknown,
  hasNumbers: boolean,
  now: Date,
): CalcProblem[] {
  if (verified !== true) return []
  const name = which === 'merit' ? 'merit formula' : 'fee schedule'
  const P = which === 'merit' ? 'MERIT' : 'FEES'
  const out: CalcProblem[] = []
  if (!hasNumbers)
    out.push({ code: `${P}_OFFICIAL_EMPTY` as CalcProblemCode, message: `The ${name} is marked official but has no numbers. Type them first, or switch "official" off.` })
  if (!isHttps(source))
    out.push({ code: `${P}_SOURCE` as CalcProblemCode, message: `The ${name} is marked official: give the web address (https://…) of the document it comes from.` })
  const day = dayOf(at)
  if (day === null)
    out.push({ code: `${P}_DATE` as CalcProblemCode, message: `The ${name} is marked official: give the date it was confirmed.` })
  else if (Date.parse(day) > now.getTime() + 24 * 3_600_000)
    out.push({ code: `${P}_DATE` as CalcProblemCode, message: `The confirmation date of the ${name} is in the future.` })
  return out
}

/**
 * Why the calculators cannot be published yet. Unofficial numbers may be published when they are well formed: the site then
 * shows its Sample label. `now` is a parameter so the rule is testable.
 */
export function calculatorPublishProblems(data: CalculatorsData | null | undefined, now: Date): CalcProblem[] {
  if (!data) return []
  const merit = meritPartProblems(data.meritParts)
  const fees = feeRowProblems(data.feeRows)
  const hasParts = (data.meritParts ?? []).some((p) => p)
  const hasRows = (data.feeRows ?? []).some((r) => r)
  return [
    ...merit,
    ...(merit.length === 0 ? provenanceProblems('merit', data.meritVerified, data.meritSource, data.meritVerifiedAt, hasParts, now) : []),
    ...fees,
    ...(fees.length === 0 ? provenanceProblems('fees', data.feesVerified, data.feesSource, data.feesVerifiedAt, hasRows, now) : []),
  ]
}
