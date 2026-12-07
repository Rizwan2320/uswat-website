import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { searchPlugin } from '@payloadcms/plugin-search'
import { Plugin } from 'payload'
import { revalidateRedirects } from '@/hooks/revalidateRedirects'
import { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import { FixedToolbarFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { urduFromEnglish } from '@/i18n/ur'
import { urduLabels } from '@/i18n/urLabels'
import { hiddenFromEditors } from '@/governance/adminMenu'
import { searchFields } from '@/search/fieldOverrides'
import { beforeSyncWithSearch } from '@/search/beforeSync'
import { mediaStoragePlugin } from './mediaStorage'
import { revalidateGoverned } from './revalidateOnChange'
import { dropSearchIndex } from '@/search/dropIndex'

import { Page, Post } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'

const generateTitle: GenerateTitle<Post | Page> = ({ doc }) => {
  return doc?.title ? `${doc.title} | University of Swat` : 'University of Swat'
}

const generateURL: GenerateURL<Post | Page> = ({ doc }) => {
  const url = getServerSideURL()

  return doc?.slug ? `${url}/${doc.slug}` : url
}

/** Public content that can be a redirect target. */
export const REDIRECT_TARGETS = ['pages', 'posts', 'notices', 'events', 'jobs', 'tenders']
/** Public content that appears in site search (FR-09). People and offices are left out until P5 decides. */
export const SEARCH_COLLECTIONS = ['pages', 'posts', 'notices', 'events', 'jobs', 'tenders', 'articles']

export const plugins: Plugin[] = [
  redirectsPlugin({
    // Every public content type that can be the target of an old address (MIG-02).
    collections: REDIRECT_TARGETS,
    overrides: {
      admin: { hidden: hiddenFromEditors, group: 'Administration' },
      // @ts-expect-error - This is a valid override, mapped fields don't resolve to the same type
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
          if ('name' in field && field.name === 'from') {
            return {
              ...field,
              admin: {
                description: 'You will need to rebuild the website when changing this field.',
              },
            }
          }
          return field
        })
      },
      hooks: {
        afterChange: [revalidateRedirects],
      },
    },
  }),
  nestedDocsPlugin({
    collections: ['categories'],
    generateURL: (docs) => docs.reduce((url, doc) => `${url}/${doc.slug}`, ''),
  }),
  seoPlugin({
    generateTitle,
    generateURL,
    // Plain wording for the picture shown when a page is shared.
    fields: ({ defaultFields }) =>
      defaultFields.map((field) =>
        'name' in field && field.name === 'image'
          ? { ...field, label: 'Picture when shared' }
          : field,
      ),
  }),
  formBuilderPlugin({
    fields: {
      payment: false,
    },
    formSubmissionOverrides: { admin: { hidden: hiddenFromEditors, group: 'Administration' } },
    formOverrides: {
      admin: { hidden: hiddenFromEditors, group: 'Administration' },
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
          if ('name' in field && field.name === 'confirmationMessage') {
            return {
              ...field,
              editor: lexicalEditor({
                features: ({ rootFeatures }) => {
                  return [
                    ...rootFeatures,
                    FixedToolbarFeature(),
                    HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
                  ]
                },
              }),
            }
          }
          return field
        })
      },
    },
  }),
  searchPlugin({
    // Drafts are not synced and unpublishing deletes the entry (plugin defaults, tested).
    collections: SEARCH_COLLECTIONS,
    // A faculty article taken down in the portal, or hidden by staff, is not synced (the `articles` collection also deletes its entry, ADR-0039).
    skipSync: ({ collectionSlug, doc }) => {
      const a = doc as { status?: string; hiddenOnSite?: boolean } | undefined
      return collectionSlug === 'articles' && (a?.status === 'unpublished' || a?.hiddenOnSite === true)
    },
    beforeSync: beforeSyncWithSearch,
    searchOverrides: {
      admin: { hidden: hiddenFromEditors, group: 'Administration' },
      // The site keeps the list of searchable records for a few minutes; any change to it drops that copy.
      hooks: { afterChange: [dropSearchIndex], afterDelete: [dropSearchIndex] },
      fields: ({ defaultFields }) => {
        return [...defaultFields, ...searchFields]
      },
    },
  }),
  // Media in Vercel Blob when BLOB_READ_WRITE_TOKEN is set, local folder otherwise (slice 3t, ADR-0014).
  mediaStoragePlugin(),
  // The public site refreshes when governed content changes (slice 3w).
  revalidateGoverned,
  // Urdu words for labels and descriptions (slice 3r). After every plugin that adds fields, before the English fill.
  urduLabels,
  // Must stay last: it copies the English words the plugins above added into Urdu.
  urduFromEnglish,
]
