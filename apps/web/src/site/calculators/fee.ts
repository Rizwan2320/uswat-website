/* Pure fee maths: the admission fee is charged once, in the first semester; tuition and other charges every semester. Whole rupees. */
import type { FeeRow } from './config'

export type FeeTotals = { admission: number; tuition: number; other: number; first: number; later: number | null; whole: number; semesters: number }

export function feeTotals(row: FeeRow): FeeTotals {
  const perSemester = row.tuition + row.other
  return {
    admission: row.admission,
    tuition: row.tuition,
    other: row.other,
    first: row.admission + perSemester,
    later: row.semesters > 1 ? perSemester : null,
    whole: row.admission + row.semesters * perSemester,
    semesters: row.semesters,
  }
}

/** Whole rupees with thousands separators, the same on the server and in the browser. */
export const rupees = (n: number): string => `Rs ${Math.round(n).toLocaleString('en-US')}`
