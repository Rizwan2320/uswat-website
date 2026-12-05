/* Pure parts of searching inside record text (docs/briefs/search-body-text.md): no CMS, no cache, so unit tests and the
   ranking code can use them. */

/** Most records kept in the index. A university's published news, notices, events, jobs, tenders and pages fit well under this. */
export const MAX_INDEX = 5000

/** Words shorter than this are not looked for inside text: they match almost everything. Urdu words are often two letters (کا, کی), so Arabic-script words may be two. */
export const MIN_BODY_WORD = 3
export const MIN_BODY_WORD_ARABIC = 2

/** For each query word, the records (`collection:id`) whose text has it. */
export type BodyIndex = Map<string, Set<string>>

/** The key a record has in a `BodyIndex`: its collection and its id there. */
export const bodyKey = (r: { type: string; docId?: number | string }): string | null => (r.docId === undefined ? null : `${r.type}:${r.docId}`)

/** Letters and digits only: the word goes into a LIKE pattern, so no wildcard can get through. */
export const safeBodyWord = (w: string): boolean =>
  [...w].length >= (/^[\p{Script=Arabic}\p{N}]+$/u.test(w) && /\p{Script=Arabic}/u.test(w) ? MIN_BODY_WORD_ARABIC : MIN_BODY_WORD) && /^[\p{L}\p{N}]+$/u.test(w)
