import { revalidateTag } from 'next/cache'
import type { PayloadRequest, RequestContext } from 'payload'

/** The tag the site's search index is cached under (kept here so the admin side does not import site code). */
export const SEARCH_INDEX_TAG = 'search-index'

/**
 * After a searchable record is added, changed or removed, the site's cached list of searchable records is dropped,
 * so the change can be found within a second or two instead of after five minutes. Never fails a save: outside a
 * Next request (a script, a seed) there is nothing to refresh. `context.disableRevalidate` switches it off, as elsewhere.
 */
export const dropSearchIndex = ({ doc, req, context }: { doc: unknown; req: PayloadRequest; context: RequestContext }) => {
  if (!context?.disableRevalidate) {
    try {
      revalidateTag(SEARCH_INDEX_TAG, 'max')
    } catch (error) {
      req.payload.logger.warn({ err: error }, 'Could not drop the search index cache')
    }
  }
  return doc
}
