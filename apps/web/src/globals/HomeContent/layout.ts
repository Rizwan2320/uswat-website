import type { Block, Field } from 'payload'

import { safeHrefValidate } from '../../governance/fields'
import { BUILT_IN_LABELS, MAX_BANDS, MAX_CARDS } from '../../site/home/homeLayout'

/* The home page layout: drag the bands into any order, take one out to hide it, add a band of your own.
   Empty list = the standard page. See site/home/homeLayout.ts for the rules the site applies and ADR-0040. */

const text = (name: string, label: string, max: number, description?: string, required = false): Field => ({
  name,
  label,
  type: 'text',
  maxLength: max,
  ...(required ? { required: true } : {}),
  ...(description ? { admin: { description } } : {}),
})
const urdu = (name: string, label: string, max: number, textarea = false): Field =>
  ({
    name,
    label,
    type: textarea ? 'textarea' : 'text',
    maxLength: max,
    admin: { description: 'Shown when a visitor switches the site to Urdu. Empty: the English words are shown.' },
  }) as Field
const link = (name: string, label: string): Field => ({
  name,
  label,
  type: 'text',
  validate: safeHrefValidate,
  admin: { description: 'A page on this site starting with /, or a full address starting with https://' },
})

/** The block for a band the page already has, chosen by name. */
export const builtInBlock = (labels: Record<string, string>): Block => ({
  slug: 'builtIn',
  admin: { components: { Label: '@/admin/BandRowLabel#BandRowLabel' } },
  labels: { singular: 'Built-in band', plural: 'Built-in bands' },
  fields: [
    {
      name: 'band',
      label: 'Which band',
      type: 'select',
      required: true,
      options: Object.entries(labels).map(([value, label]) => ({ value, label })),
      admin: { description: 'A band the website already has. Its words and pictures are edited where they always were.' },
    },
  ],
})
const builtIn = builtInBlock(BUILT_IN_LABELS)

export const textBand: Block = {
  slug: 'textBand',
  admin: { components: { Label: '@/admin/BandRowLabel#BandRowLabel' } },
  labels: { singular: 'Text band', plural: 'Text bands' },
  fields: [
    text('heading', 'Heading', 80, undefined, true),
    urdu('headingUr', 'Heading (Urdu)', 80),
    { name: 'body', label: 'Text', type: 'textarea', required: true, maxLength: 1500, admin: { description: 'Plain text. A blank line starts a new paragraph.' } },
    urdu('bodyUr', 'Text (Urdu)', 1500, true),
    text('buttonLabel', 'Button text (optional)', 30),
    urdu('buttonLabelUr', 'Button text (Urdu)', 30),
    link('buttonHref', 'Button goes to'),
    {
      name: 'tone',
      label: 'Colour of the band',
      type: 'select',
      defaultValue: 'light',
      options: [
        { value: 'light', label: 'Light (the page colour)' },
        { value: 'green', label: 'Deep green with light text' },
      ],
    },
  ],
}

export const pictureBand: Block = {
  slug: 'pictureBand',
  admin: { components: { Label: '@/admin/BandRowLabel#BandRowLabel' } },
  labels: { singular: 'Picture band', plural: 'Picture bands' },
  fields: [
    text('heading', 'Heading (optional)', 80),
    urdu('headingUr', 'Heading (Urdu)', 80),
    {
      name: 'picture',
      label: 'Picture',
      type: 'upload',
      relationTo: 'media',
      required: true,
      admin: { description: 'From Media. It needs its rights status and a description (alt text) there; a picture with blocked rights is not shown.' },
    },
    text('caption', 'Caption (optional)', 160),
    urdu('captionUr', 'Caption (Urdu)', 160),
  ],
}

export const cardsBand: Block = {
  slug: 'cardsBand',
  admin: { components: { Label: '@/admin/BandRowLabel#BandRowLabel' } },
  labels: { singular: 'Cards band', plural: 'Cards bands' },
  fields: [
    text('heading', 'Heading (optional)', 80),
    urdu('headingUr', 'Heading (Urdu)', 80),
    {
      name: 'cards',
      label: 'Cards',
      type: 'array',
      required: true,
      minRows: 1,
      maxRows: MAX_CARDS,
      labels: { singular: 'Card', plural: 'Cards' },
      admin: { initCollapsed: true, description: `One to ${MAX_CARDS} cards, side by side. Drag to reorder.` },
      fields: [
        text('title', 'Title', 60, undefined, true),
        urdu('titleUr', 'Title (Urdu)', 60),
        { name: 'text', label: 'Text', type: 'textarea', required: true, maxLength: 220 },
        urdu('textUr', 'Text (Urdu)', 220, true),
        link('href', 'Card goes to (optional)'),
      ],
    },
  ],
}

/** A built-in band may be listed once. (Draft saves skip validation; the site also drops a repeat, so a draft can never double a band.) */
export const bandsValidateFor =
  (labels: Record<string, string>) =>
  (value: unknown): true | string => {
    const rows = Array.isArray(value) ? (value as { blockType?: string; band?: string }[]) : []
    const seen = new Set<string>()
    for (const r of rows) {
      if (r.blockType !== 'builtIn' || !r.band) continue
      if (seen.has(r.band)) return `The band "${labels[r.band] ?? r.band}" is in the list twice. Keep one.`
      seen.add(r.band)
    }
    return true
  }
export const bandsValidate = bandsValidateFor(BUILT_IN_LABELS)

export const layoutField: Field = {
  name: 'layout',
  label: 'Page layout',
  type: 'group',
  admin: {
    description:
      'The bands on the home page, below the photographs and statistics bar. Drag the rows to put the bands in the order you want, remove a built-in band to hide it, or add a band of your own. Leave the list empty to keep the standard page; once you add rows, this list is the whole page below the statistics bar.',
  },
  fields: [
    {
      name: 'bands',
      label: 'Bands',
      type: 'blocks',
      blocks: [builtIn, textBand, pictureBand, cardsBand],
      maxRows: MAX_BANDS,
      admin: { initCollapsed: true },
      validate: bandsValidate,
    },
  ],
}
