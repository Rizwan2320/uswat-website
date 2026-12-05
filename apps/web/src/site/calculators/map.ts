import { dayOf, feeRowProblems, meritPartProblems, type CalculatorsData } from '../../governance/calculators'

import { FEES, MERIT, provenanceComplete, type FeesConfig, type MeritConfig, type Provenance } from './config'

/** What the calculators use. */
export type CalculatorsView = { merit: MeritConfig; fees: FeesConfig }

/** The Sample values the page falls back to. Always Sample. */
export const SAMPLE_VIEW: CalculatorsView = { merit: MERIT, fees: FEES }

const provenanceOf = (verified: unknown, source: unknown, at: unknown): Provenance => {
  if (verified !== true) return { verified: false }
  const p: Provenance = { verified: true, source: typeof source === 'string' ? source.trim() : undefined, verifiedAt: dayOf(at) ?? undefined }
  // "Official" only counts with a source address and a date: anything less is shown as Sample.
  return provenanceComplete(p) ? p : { verified: false }
}

/**
 * The published `admission-calculators` global as the calculators use it. Each calculator is taken on its own: when its list is
 * empty or has any problem, that calculator keeps the Sample values and the Sample label (never a half-valid formula), and the
 * other one is not affected. A number is labelled official only with its source address and date.
 */
export function toCalculators(doc: CalculatorsData | null | undefined): CalculatorsView {
  if (!doc) return SAMPLE_VIEW
  const parts = (doc.meritParts ?? []).filter((p): p is NonNullable<typeof p> => !!p)
  const rows = (doc.feeRows ?? []).filter((r): r is NonNullable<typeof r> => !!r)
  const meritOk = parts.length > 0 && meritPartProblems(parts).length === 0
  const feesOk = rows.length > 0 && feeRowProblems(rows).length === 0
  return {
    merit: meritOk
      ? {
          provenance: provenanceOf(doc.meritVerified, doc.meritSource, doc.meritVerifiedAt),
          parts: parts.map((p, i) => ({ key: `part${i + 1}`, label: String(p.label).trim(), weight: Number(p.weight) })),
        }
      : MERIT,
    fees: feesOk
      ? {
          provenance: provenanceOf(doc.feesVerified, doc.feesSource, doc.feesVerifiedAt),
          rows: rows.map((r, i) => ({ id: `row${i + 1}`, name: String(r.name).trim(), semesters: Number(r.semesters), admission: Number(r.admission), tuition: Number(r.tuition), other: Number(r.other) })),
        }
      : FEES,
  }
}
