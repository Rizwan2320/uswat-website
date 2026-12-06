import type { Access, CollectionConfig, Where } from 'payload'

import { actorFromRequest } from '../governance/roles'
import { LANGUAGES, LIMITS, TOPICS } from '../modules/portal/articles/types'
import { ARTICLE_TOPIC_LABELS } from './articleTopics'

/**
 * Faculty articles (FP-27, ADR-0032; this collection ADR-0039). An article arrives from the faculty portal already approved by a
 * reviewer there, so it is not a governed record: no draft stage, no editor workflow. It is written only by the signed receiver
 * (`modules/articleReceiver/applyArticle.ts`, Local API, system actor). Nobody creates, changes or deletes a row through the REST API
 * or the admin. Staff read every row; the public reads only `published` rows. The audit plugin logs every write like any other.
 *
 * `blocks` is the only thing the public page draws; `body` is the author's markup, kept for the record and never rendered.
 * The department of an article is the department of its author's People record, read at display time.
 */
const none: Access = () => false

/** Staff (any signed-in role, the auditor included) see every row; everyone else sees published rows only. */
const read: Access = ({ req }): boolean | Where => {
  if (actorFromRequest(req).kind === 'user') return true
  return { status: { equals: 'published' } }
}

const readOnly = { readOnly: true } as const

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'Faculty article', plural: 'Faculty articles' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'author', 'status', 'approvedAt'],
    group: 'Content',
    description:
      'Articles sent from the faculty portal after a reviewer approved them. They cannot be edited here: the author changes the text in the portal and sends it again. To take one down, use Take down in the portal.',
  },
  access: { create: none, update: none, delete: none, read },
  hooks: {
    // A taken-down article must leave site search at once. The search plugin only drops an entry when a draft is unpublished, and an
    // article has no drafts, so the entry is deleted here (and `skipSync` in the plugin config stops it coming back until a new publish).
    afterChange: [
      async ({ doc, req }) => {
        if (doc?.status === 'unpublished') {
          await req.payload.delete({ collection: 'search', where: { and: [{ 'doc.relationTo': { equals: 'articles' } }, { 'doc.value': { equals: doc.id } }] }, req, overrideAccess: true })
        }
        return doc
      },
    ],
  },
  defaultSort: '-approvedAt',
  fields: [
    {
      name: 'portalId',
      label: 'Portal article number',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: { ...readOnly, description: 'The article number in the faculty portal. A message with the same number replaces this row.' },
    },
    {
      name: 'slug',
      label: 'Address name',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (v: unknown) => (typeof v === 'string' && /^[a-z0-9-]{1,80}$/.test(v) ? true : 'Lower-case letters, numbers and hyphens only, up to 80.'),
      admin: { ...readOnly, description: 'Fixed at the first approval; the article is at /articles/ followed by this.' },
    },
    { name: 'title', label: 'Title', type: 'text', required: true, maxLength: LIMITS.title, admin: readOnly },
    { name: 'summary', label: 'Summary', type: 'textarea', required: true, maxLength: LIMITS.summary, admin: readOnly },
    {
      name: 'body',
      label: 'Text as the author wrote it',
      type: 'textarea',
      required: true,
      maxLength: LIMITS.bodyMax,
      admin: { ...readOnly, description: 'Kept for the record. The public page draws the checked blocks below, never this text.' },
    },
    {
      name: 'blocks',
      label: 'Checked content blocks',
      type: 'json',
      required: true,
      admin: { ...readOnly, description: 'The block tree the reviewer approved. The only content the public page shows.' },
    },
    {
      name: 'topic',
      label: 'Topic',
      type: 'select',
      options: TOPICS.map((value) => ({ value, label: ARTICLE_TOPIC_LABELS[value] })),
      index: true,
      admin: readOnly,
    },
    { name: 'readingMinutes', label: 'Minutes to read', type: 'number', required: true, min: 1, max: 600, admin: readOnly },
    {
      name: 'language',
      label: 'Language of the article',
      type: 'select',
      required: true,
      defaultValue: 'en',
      options: LANGUAGES.map((value) => ({ value, label: value === 'ur' ? 'Urdu' : 'English' })),
      admin: readOnly,
    },
    {
      name: 'keywords',
      label: 'Keywords',
      type: 'array',
      maxRows: LIMITS.keywords,
      admin: readOnly,
      fields: [{ name: 'keyword', label: 'Keyword', type: 'text', required: true, maxLength: LIMITS.keywordMax }],
    },
    {
      name: 'department',
      label: 'Department as the portal named it',
      type: 'text',
      required: true,
      maxLength: 80,
      admin: { ...readOnly, description: 'A fallback name only. The department shown on the site is the author’s department.' },
    },
    {
      name: 'author',
      label: 'Author',
      type: 'relationship',
      relationTo: 'people',
      required: true,
      index: true,
      admin: readOnly,
    },
    { name: 'approvedAt', label: 'Approved on', type: 'date', required: true, index: true, admin: { ...readOnly, date: { pickerAppearance: 'dayAndTime' } } },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      required: true,
      defaultValue: 'published',
      index: true,
      options: [
        { label: 'On the website', value: 'published' },
        { label: 'Taken down', value: 'unpublished' },
      ],
      admin: readOnly,
    },
  ],
}
