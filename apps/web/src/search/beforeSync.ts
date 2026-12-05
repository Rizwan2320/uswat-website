import { BeforeSync, DocToSync } from '@payloadcms/plugin-search/types'

import { bodyFields, recordText } from './bodyText'

/**
 * The text of the record in every language, so the one search entry finds words in English and in Urdu whichever language
 * the save was made in (the plugin syncs one language at a time). A language that cannot be read is left out: saving never fails here.
 */
async function textInAllLanguages(req: Parameters<BeforeSync>[0]['req'], collection: string, id: string | number, current: unknown): Promise<string[]> {
  const codes = req.payload.config.localization ? req.payload.config.localization.localeCodes : []
  if (codes.length === 0) return [recordText(collection, current)]
  const texts: string[] = []
  for (const locale of codes) {
    try {
      const doc = await req.payload.findByID({ collection: collection as never, id, locale: locale as 'en' | 'ur', fallbackLocale: false, depth: 0, req })
      texts.push(recordText(collection, doc))
    } catch (err) {
      req.payload.logger.warn({ err, collection, id, locale }, 'Search could not read the text of a record in one language')
    }
  }
  return texts
}

export const beforeSyncWithSearch: BeforeSync = async ({ req, originalDoc, searchDoc }) => {
  const {
    doc: { relationTo: collection },
  } = searchDoc

  const { slug, id, categories, title, meta } = originalDoc

  const modifiedDoc: DocToSync = {
    ...searchDoc,
    slug,
    meta: {
      ...meta,
      title: meta?.title || title,
      image: meta?.image?.id || meta?.image,
      description: meta?.description,
    },
    categories: [],
    ...bodyFields(await textInAllLanguages(req, collection, id, originalDoc)),
  }

  if (categories && Array.isArray(categories) && categories.length > 0) {
    const populatedCategories: { id: string | number; title: string }[] = []
    for (const category of categories) {
      if (!category) {
        continue
      }

      if (typeof category === 'object') {
        populatedCategories.push(category)
        continue
      }

      const doc = await req.payload.findByID({
        collection: 'categories',
        id: category,
        disableErrors: true,
        depth: 0,
        select: { title: true },
        req,
      })

      if (doc !== null) {
        populatedCategories.push(doc)
      } else {
        console.error(
          `Failed. Category not found when syncing collection '${collection}' with id: '${id}' to search.`,
        )
      }
    }

    modifiedDoc.categories = populatedCategories.map((each) => ({
      relationTo: 'categories',
      categoryID: String(each.id),
      title: each.title,
    }))
  }

  return modifiedDoc
}
