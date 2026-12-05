import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { SEARCH_INDEX_TAG } from '@/search/dropIndex'

import { MAX_INDEX, safeBodyWord, type BodyIndex } from './bodyIndex'

/* Words inside records (docs/briefs/search-body-text.md, ADR-0037). The text is matched in the database, one query per query
   word, and only the short list of matching records is kept in the data cache (under the search tag, five minutes). The text
   itself is never cached: the platform refuses entries over 2 MB. */

const keysFor = unstable_cache(
  async (word: string): Promise<string[]> => {
    const payload = await getPayload({ config: configPromise })
    // A hidden field cannot be queried under access control, so this read skips it. It is safe here: the search collection
    // is public to read, only the record ids are selected, and the text is never returned.
    const res = await payload.find({
      collection: 'search',
      overrideAccess: true,
      depth: 0,
      limit: MAX_INDEX,
      pagination: false,
      select: { doc: true },
      where: { bodyFolded: { contains: word } },
    } as never)
    return (res.docs as unknown as { doc?: { relationTo?: string; value?: number | string | { id: number | string } } }[]).flatMap((d) => {
      const v = d.doc?.value
      const id = v && typeof v === 'object' ? v.id : v
      return d.doc?.relationTo && id !== undefined && id !== null ? [`${d.doc.relationTo}:${id}`] : []
    })
  },
  ['search-body-word'],
  { tags: [SEARCH_INDEX_TAG], revalidate: 300 },
)

/** The records whose text has each word. A failure only means no text matches: title search carries on. */
export async function loadBodyIndex(words: string[]): Promise<BodyIndex> {
  const index: BodyIndex = new Map()
  await Promise.all(
    words.filter(safeBodyWord).map(async (w) => {
      try {
        index.set(w, new Set(await keysFor(w)))
      } catch (err) {
        const payload = await getPayload({ config: configPromise })
        payload.logger.warn({ err }, 'Search could not look inside record text; results use titles and summaries only')
      }
    }),
  )
  return index
}

/** The text of these search records, by search-record id, for excerpts. Empty on any failure. */
export async function loadBodyTexts(ids: (number | string)[]): Promise<Map<number | string, string>> {
  const out = new Map<number | string, string>()
  if (ids.length === 0) return out
  try {
    const payload = await getPayload({ config: configPromise })
    const res = await payload.find({
      collection: 'search',
      overrideAccess: true, // as above: public collection, one field selected, ids come from the visitor-visible results
      showHiddenFields: true,
      depth: 0,
      limit: ids.length,
      pagination: false,
      select: { bodyText: true },
      where: { id: { in: ids } },
    } as never)
    for (const d of res.docs as unknown as { id: number | string; bodyText?: string | null }[]) if (d.bodyText) out.set(d.id, d.bodyText)
  } catch {
    /* no excerpts, the result still shows */
  }
  return out
}
