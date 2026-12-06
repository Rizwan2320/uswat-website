/**
 * The words of an office, directorate or service page (slice 3bk).
 *
 * Until now the rich office pages (`/administration/<slug>`, the campuses, the library, the QEC, the calendar and so on) read only
 * the office's name from the CMS. Everything else was written in code (`src/site/offices/profiles`). This group holds the same
 * sections as the profile, so a head of office can change them; a section left empty falls back to the profile
 * (`src/site/offices/cmsContent.ts`). Plain text only, like the department pages (src/governance/plainText.ts). Lists share
 * their rows across languages; only the words inside a row are translated.
 */
import type { ArrayField, Field } from 'payload'

import { safeHrefValidate } from '../governance/fields'

import { pageColoursField } from './academics/pageColours'
import { iconField, line, paragraph, paragraphsField, plainTextValidate } from './academics/pageFields'

const isoDate: Field = {
  name: 'date',
  label: 'Date',
  type: 'text',
  required: true,
  maxLength: 10,
  validate: (value: unknown) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? true : 'Write the date as year-month-day, for example 2025-08-26.',
  admin: { description: 'Year-month-day, as the university writes it.' },
}

const list = (name: string, label: string, singular: string, max: number, description: string, fields: Field[], dbName?: string): ArrayField => ({
  name,
  label,
  type: 'array',
  ...(dbName ? { dbName } : {}),
  maxRows: max,
  labels: { singular, plural: label },
  admin: { description: `${description} Up to ${max}.`, initCollapsed: true },
  fields,
})

export const officePageContentField: Field = {
  name: 'pageContent',
  label: 'Page content',
  type: 'group',
  admin: {
    description:
      'The sections of the office page. Plain text only: no links in sentences, no formatting. A part left empty shows the standard text for that section.',
  },
  fields: [
    paragraph('lead', {
      label: 'Opening line',
      maxLength: 300,
      description: 'One sentence in the card at the top of the page.',
    }),
    paragraphsField('about', 'About the office', 6),
    list('stats', 'Figures', 'Figure', 4, 'Short numbers shown at the top, for example "Since 2012".', [
      { name: 'value', label: 'Number or short text', type: 'text', required: true, maxLength: 20, validate: plainTextValidate },
      line('label', { label: 'What it counts', maxLength: 80 }),
    ]),
    line('servicesTitle', { label: 'Services heading', maxLength: 80, description: 'The heading above the services. Leave empty for "Services".' }),
    list(
      'services',
      'Services',
      'Service',
      12,
      'What the office does, each with an icon.',
      [iconField, line('title', { label: 'Title', maxLength: 80 }), paragraph('text', { label: 'Text', maxLength: 500 })],
      'office_services',
    ),
    list('statements', 'Statements', 'Statement', 3, 'For example the vision and the mission.', [
      line('title', { label: 'Title', maxLength: 80 }),
      paragraph('body', { label: 'Text', maxLength: 2500, description: 'Separate paragraphs with a blank line.' }),
    ]),
    list(
      'itemLists',
      'Lists',
      'List',
      20,
      'Plain lists with a heading: programmes, objectives, documents the page names.',
      [
        line('title', { label: 'Heading', maxLength: 160 }),
        list('items', 'Items', 'Item', 150, 'One line each.', [line('text', { label: 'Item', maxLength: 300 })], 'office_list_items'),
        paragraph('note', { label: 'Note under the list', maxLength: 400 }),
        line('short', { label: 'Short name', maxLength: 60, description: 'Only for the downloads page.' }),
        {
          name: 'href',
          label: 'Link for the whole list',
          type: 'text',
          validate: safeHrefValidate,
          admin: { description: 'Only for the downloads page.' },
        },
      ],
      'office_lists',
    ),
    line('milestonesTitle', { label: 'Dates heading', maxLength: 80, description: 'Leave empty for "Dates".' }),
    list('milestones', 'Dates', 'Date', 20, 'Dated items, oldest first.', [isoDate, line('title', { label: 'What happened', maxLength: 300 })]),
    list('links', 'Where to go', 'Link', 12, 'Portals, forms and pages the office points to.', [
      line('label', { label: 'Label', maxLength: 100 }),
      { name: 'href', label: 'Address', type: 'text', required: true, validate: safeHrefValidate },
    ]),
    paragraph('address', { label: 'Address', maxLength: 200 }),
    list('people', 'People', 'Person', 24, 'Names and titles shown under "Who to ask". No telephone or e-mail here.', [
      line('name', { label: 'Name', maxLength: 100 }),
      line('title', { label: 'Title', maxLength: 140 }),
    ]),
    pageColoursField,
  ],
}
