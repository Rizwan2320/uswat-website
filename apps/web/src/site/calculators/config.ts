/* The Sample numbers behind the calculators: what the page shows until real ones are published in Admin, Admission calculators.
   THEY ARE SAMPLE VALUES: the repo holds no real merit formula and no real fee table (the university's own Admission Rules and Fee
   Structure pages are empty, see offices/profiles/admissions-hub.ts), and the plan forbids invented facts. While a calculator's numbers
   are not official the page shows a Sample label next to every result. To go live: in Admin, Admission calculators, type the official
   numbers, switch "official" on and fill the source (an https address of the document) and the date, then publish; publishing is
   refused without them (src/governance/calculators.ts). Nothing is edited in this file for that any more. */

import { CALC_LIMITS, type FeeRow, type MeritPart, type Provenance } from '../../governance/calculators'

export { CALC_LIMITS }
export type { FeeRow, MeritPart, Provenance }
export type MeritConfig = { provenance: Provenance; parts: MeritPart[] }
export type FeesConfig = { provenance: Provenance; rows: FeeRow[] }

export const MERIT: MeritConfig = {
  provenance: { verified: false },
  parts: [
    { key: 'matric', label: 'Matric (SSC)', weight: 10 },
    { key: 'inter', label: 'Intermediate (HSSC)', weight: 40 },
    { key: 'test', label: 'Entry test', weight: 50 },
  ],
}

export const FEES: FeesConfig = {
  provenance: { verified: false },
  rows: [
    { id: 'sample-ug', name: 'Sample undergraduate programme', semesters: 8, admission: 10000, tuition: 20000, other: 5000 },
    { id: 'sample-ms', name: 'Sample master’s programme', semesters: 4, admission: 10000, tuition: 30000, other: 5000 },
  ],
}

/** True when a calculator may drop its Sample label: it is marked verified and names a source address and a date. */
export const provenanceComplete = (p: Provenance): boolean => p.verified && /^https:\/\/\S+$/.test(p.source ?? '') && /^\d{4}-\d{2}-\d{2}$/.test(p.verifiedAt ?? '')
/** Shown as Sample unless the numbers are verified with a source. */
export const isSample = (p: Provenance): boolean => !provenanceComplete(p)
