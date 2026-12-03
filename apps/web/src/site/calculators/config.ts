/* The numbers behind the calculators. THEY ARE SAMPLE VALUES: the repo holds no real merit formula and no real fee table (the university's
   own Admission Rules and Fee Structure pages are empty, see offices/profiles/admissions-hub.ts), and the plan forbids invented facts.
   While `verified` is false the page shows a Sample label next to every result. To go live: type the official numbers, set `verified: true`
   and fill `source` (an https address of the document) and `verifiedAt` (YYYY-MM-DD). A test fails if `verified` is true without both. */

export type Provenance = { verified: boolean; source?: string; verifiedAt?: string }

export type MeritPart = { key: string; label: string; /** Share of the aggregate, in percent. The shares add up to 100. */ weight: number }
export type FeeRow = { id: string; name: string; /** Semesters in the programme. */ semesters: number; /** One-time, charged in the first semester (Rs). */ admission: number; /** Per semester (Rs). */ tuition: number; /** Other per-semester charges (Rs). */ other: number }

export const MERIT: { provenance: Provenance; parts: MeritPart[] } = {
  provenance: { verified: false },
  parts: [
    { key: 'matric', label: 'Matric (SSC)', weight: 10 },
    { key: 'inter', label: 'Intermediate (HSSC)', weight: 40 },
    { key: 'test', label: 'Entry test', weight: 50 },
  ],
}

export const FEES: { provenance: Provenance; rows: FeeRow[] } = {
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
