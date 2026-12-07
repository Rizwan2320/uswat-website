import { revalidatePath, revalidateTag } from 'next/cache'
import type { Access, CollectionConfig, Field, Where } from 'payload'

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

/** The public sees an article that is on the website and has not been hidden by staff (ADR-0039, amended 2026-12-07). */
const PUBLIC_ROW: Where = { and: [{ status: { equals: 'published' } }, { hiddenOnSite: { not_equals: true } }] }

/** Staff (any signed-in role, the auditor included) see every row; everyone else sees visible rows only. */
const read: Access = ({ req }): boolean | Where => {
  if (actorFromRequest(req).kind === 'user') return true
  return PUBLIC_ROW
}

/**
 * What the website team can do to an article: hide it from the public pages and bring it back, pin it to the home page band,
 * and give it a picture. Platform Admin and Site Manager only. Every other field is locked at field level below, so a request that tries to change the text, the author or the status
 * is refused; the author still corrects an article in the portal and sends it again.
 */
const canManage: Access = ({ req }) => {
  const actor = actorFromRequest(req)
  return actor.kind === 'user' && (actor.role === 'platformAdmin' || actor.role === 'siteManager')
}

/** Drop the cached public pages that show an article, so a hide or an unhide is visible at once. Never throws. */
function refreshArticlePages(slug: unknown, authorId: unknown, log: { warn: (o: unknown, m: string) => void }): void {
  try {
    revalidateTag('list:articles', 'max')
    revalidateTag('content-sitemap', 'max')
    revalidatePath('/')
    revalidatePath('/articles')
    if (typeof slug === 'string') revalidatePath(`/articles/${slug}`)
    if (typeof authorId === 'string' || typeof authorId === 'number') revalidatePath('/people', 'layout')
  } catch (error) {
    log.warn({ err: error }, 'Could not refresh the public site cache after hiding, showing, pinning or changing the picture of an article')
  }
}

const readOnly = { readOnly: true } as const
/** The only fields the website team may change; every other field is locked below. */
const STAFF_FIELDS = ['hiddenOnSite', 'hiddenNote', 'pinnedToHome', 'picture']

export const Articles: CollectionConfig = {
  slug: 'articles',
  labels: { singular: 'Faculty article', plural: 'Faculty articles' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'author', 'status', 'hiddenOnSite', 'pinnedToHome', 'approvedAt'],
    group: 'Content',
    description:
      'Articles sent from the faculty portal after a reviewer approved them. The text cannot be edited here: the author changes it in the portal and sends it again, and takes one down there with Take down. What the website team can do here is hide an article from the public site (Platform Admin and Site Manager), and show it again. Hiding does not change the portal.',
  },
  access: { create: none, update: canManage, delete: none, read },
  hooks: {
    // A taken-down or hidden article must leave site search at once. The search plugin only drops an entry when a draft is unpublished,
    // and an article has no drafts, so the entry is deleted here (and `skipSync` in the plugin config stops it coming back while it is
    // down or hidden; showing it again syncs it afresh).
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (doc?.status === 'unpublished' || doc?.hiddenOnSite === true) {
          await req.payload.delete({ collection: 'search', where: { and: [{ 'doc.relationTo': { equals: 'articles' } }, { 'doc.value': { equals: doc.id } }] }, req, overrideAccess: true })
        }
        const mediaId = (v: unknown) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v) ?? null
        const changed =
          Boolean(previousDoc?.hiddenOnSite) !== Boolean(doc?.hiddenOnSite) ||
          Boolean(previousDoc?.pinnedToHome) !== Boolean(doc?.pinnedToHome) ||
          mediaId(previousDoc?.picture) !== mediaId(doc?.picture)
        if (previousDoc && changed) {
          refreshArticlePages(doc?.slug, typeof doc?.author === 'object' ? doc.author?.id : doc?.author, req.payload.logger)
        }
        return doc
      },
    ],
  },
  defaultSort: '-approvedAt',
  fields: ([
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
    {
      name: 'hiddenOnSite',
      label: 'Hide from the website',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: {
        position: 'sidebar',
        description:
          'Tick to take this article off every public page and out of site search, for example while a problem is looked into. The author and the text are not touched. Untick to show it again. The author sees nothing change in the portal.',
      },
    },
    {
      name: 'hiddenNote',
      label: 'Why it is hidden (internal note, never shown on the site)',
      type: 'textarea',
      maxLength: 300,
      admin: { position: 'sidebar', condition: (data) => data?.hiddenOnSite === true },
      validate: (value: unknown, { siblingData }: { siblingData?: { hiddenOnSite?: boolean } }) =>
        siblingData?.hiddenOnSite && !String(value ?? '').trim() ? 'Write a short reason, so the next person knows why it is hidden.' : true,
    },
    {
      name: 'pinnedToHome',
      label: 'Pin to the home page',
      type: 'checkbox',
      defaultValue: false,
      index: true,
      admin: {
        position: 'sidebar',
        description:
          'Tick to put this article first in the "From our Faculty" band on the home page. The band shows three cards: pinned articles first (newest first), then the newest others. A hidden or taken-down article is never shown, pinned or not.',
      },
    },
    {
      name: 'picture',
      label: 'Article picture',
      type: 'upload',
      relationTo: 'media',
      admin: {
        position: 'sidebar',
        description:
          'Optional. Shown on the home band, the Articles list and the article page. Without one the band shows the author\'s public photo, then their initials. The picture needs its rights status and a description (alt text) in Media; one with blocked rights is not shown.',
      },
    },
  ] as Field[]).map((f) => (!('name' in f) || STAFF_FIELDS.includes(f.name) ? f : { ...f, access: { ...('access' in f ? f.access : {}), update: none } } as Field)),
}
