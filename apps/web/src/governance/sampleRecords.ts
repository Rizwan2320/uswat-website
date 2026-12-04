/**
 * Sample records (slice 3bh). The Sample organisation data is labelled "Sample ..." on purpose (plan rule 3: nothing
 * is shown as real that is not), and it sits in the same collections as the real pages. In a picker that lists pages
 * to give an account, the real names must come first and alone: once a list holds a real record, the Sample ones are
 * left out of it. A list that holds only Sample records keeps them, so a picker is never empty because of this.
 * Nothing is hidden anywhere else and nothing is deleted.
 */
export const isSampleName = (name: unknown): boolean =>
  typeof name === 'string' && /^sample\b/i.test(name.trim())

export function dropSamples<T>(rows: readonly T[], nameOf: (row: T) => unknown): T[] {
  const real = rows.filter((r) => !isSampleName(nameOf(r)))
  return real.length > 0 ? real : [...rows]
}
