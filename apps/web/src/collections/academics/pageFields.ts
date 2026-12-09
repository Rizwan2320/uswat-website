/**
 * Building blocks for the public page content of departments (slice 3ad) and programmes (slice 3ae).
 * Everything an editor types here is plain text (src/governance/plainText.ts), lists have the
 * maximums the page layout is tested up to, and a list is shared across languages: only the words
 * inside each row are localized, so the Urdu editor does not rebuild rows, icons or pictures.
 */
import type {
  ArrayField,
  Field,
  GroupField,
  TextareaFieldValidation,
  TextFieldManyValidation,
  TextFieldSingleValidation,
} from 'payload'
import { text, textarea } from 'payload/shared'

import { safeHrefValidate } from '../../governance/fields'
import { PLAIN_TEXT_MESSAGE, plainTextProblem } from '../../governance/plainText'

/** The 20 icons the public pages can draw. Keep equal to `IconName` in `src/site/academics/types.ts`. */
export const ACADEMIC_ICONS = [
  'code',
  'layers',
  'network',
  'chart',
  'brain',
  'flask',
  'book',
  'briefcase',
  'users',
  'trophy',
  'spark',
  'shield',
  'cloud',
  'phone',
  'search',
  'rocket',
  'globe',
  'cap',
  'gear',
  'database',
] as const

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const plainTextValidate: TextFieldSingleValidation = (value, options) => {
  const base = text(value, options)
  if (base !== true) return base
  const problem = plainTextProblem(value)
  return problem ? PLAIN_TEXT_MESSAGE[problem] : true
}

export const plainTextareaValidate: TextareaFieldValidation = (value, options) => {
  const base = textarea(value, options)
  if (base !== true) return base
  const problem = plainTextProblem(value)
  return problem ? PLAIN_TEXT_MESSAGE[problem] : true
}

export const plainTextManyValidate: TextFieldManyValidation = (value, options) => {
  const base = text(value as never, options as never)
  if (base !== true) return base
  for (const item of Array.isArray(value) ? value : []) {
    const problem = plainTextProblem(item)
    if (problem) return PLAIN_TEXT_MESSAGE[problem]
  }
  return true
}

type Described = { label?: string; description?: string }

/** A short line of plain text, shown in the language being edited. */
export const line = (name: string, o: Described & { maxLength?: number } = {}): Field => ({
  name,
  type: 'text',
  localized: true,
  maxLength: o.maxLength ?? 140,
  validate: plainTextValidate,
  ...(o.label ? { label: o.label } : {}),
  ...(o.description ? { admin: { description: o.description } } : {}),
})

/** A few sentences of plain text. */
export const paragraph = (name: string, o: Described & { maxLength?: number } = {}): Field => ({
  name,
  type: 'textarea',
  localized: true,
  maxLength: o.maxLength ?? 500,
  validate: plainTextareaValidate,
  ...(o.label ? { label: o.label } : {}),
  ...(o.description ? { admin: { description: o.description } } : {}),
})

/** One of the icons the pages can draw. Shared across languages. */
export const iconField: Field = {
  name: 'icon',
  label: 'Icon',
  type: 'select',
  required: true,
  options: ACADEMIC_ICONS.map((value) => ({ label: cap(value), value })),
  admin: { description: 'The small picture drawn beside the title.' },
}

/** A picture from the media library. Alt text and rights are checked when the item is published. */
export const pictureField = (name: string, label: string, description: string): Field => ({
  name,
  label,
  type: 'upload',
  relationTo: 'media',
  admin: { description },
})

/** Short words or names (tools, tags, course names). Not translated. */
export const shortListField = (
  name: string,
  label: string,
  description: string,
  o: { max?: number; maxLength?: number } = {},
): Field => ({
  name,
  label,
  type: 'text',
  hasMany: true,
  maxRows: o.max ?? 6,
  maxLength: o.maxLength ?? 40,
  validate: plainTextManyValidate,
  admin: { description },
})

/** A list of icon, title and text: highlights, careers, student life, research areas, tracks. */
export function iconTitledList(
  name: string,
  o: {
    label: string
    singular: string
    max: number
    description: string
    extra?: Field[]
    /** A shorter database name, when the generated versions-table names would pass 63 characters. */
    dbName?: string
  },
): ArrayField {
  return {
    name,
    label: o.label,
    type: 'array',
    ...(o.dbName ? { dbName: o.dbName } : {}),
    maxRows: o.max,
    labels: { singular: o.singular, plural: o.label },
    admin: { description: `${o.description} Up to ${o.max}.`, initCollapsed: true },
    fields: [
      iconField,
      line('title', { label: 'Title', maxLength: 80 }),
      paragraph('text', { label: 'Text', maxLength: 300 }),
      ...(o.extra ?? []),
    ],
  }
}

/** Questions and answers. */
export const faqField: ArrayField = {
  name: 'faq',
  label: 'Questions and answers',
  type: 'array',
  maxRows: 12,
  labels: { singular: 'Question', plural: 'Questions' },
  admin: { description: 'Common questions, up to 12.', initCollapsed: true },
  fields: [
    line('question', { label: 'Question', maxLength: 160 }),
    paragraph('answer', { label: 'Answer', maxLength: 600 }),
  ],
}

/** The kinds of work an alumni card can show. Keep equal to `AlumniKind` in `src/site/academics/alumni.ts`. */
export const ALUMNI_KINDS = ['Thesis', 'Final-year project', 'Research paper'] as const

/**
 * "Our alumni" on a department or programme page (slice 3at): graduates whose work the department wants to
 * show. Each is a card on the page; the card links to the work when a link is given. A photograph is only
 * for someone who agreed to it.
 */
export const alumniField: ArrayField = {
  name: 'alumni',
  label: 'Alumni',
  type: 'array',
  maxRows: 6,
  labels: { singular: 'Alumnus', plural: 'Alumni' },
  admin: {
    description:
      'Graduates whose work you want to show, up to 6. Add a photograph only with the person’s consent. Leave empty to show the example entries.',
    initCollapsed: true,
  },
  fields: [
    line('name', { label: 'Name', maxLength: 80 }),
    {
      name: 'classOf',
      label: 'Year of graduation',
      type: 'number',
      required: true,
      min: 1990,
      max: 2100,
    },
    {
      name: 'kind',
      label: 'Kind of work',
      type: 'select',
      required: true,
      options: ALUMNI_KINDS.map((value) => ({ label: value, value })),
    },
    line('headline', {
      label: 'Headline',
      maxLength: 140,
      description: 'What the work is, in one line.',
    }),
    paragraph('summary', {
      label: 'Summary',
      maxLength: 400,
      description: 'Two or three sentences about the work.',
    }),
    pictureField(
      'photo',
      'Photograph',
      'A portrait, about 4:5. Only with the person’s consent. It needs alt text in the media library.',
    ),
    {
      name: 'workUrl',
      label: 'Link to the work',
      type: 'text',
      validate: safeHrefValidate,
      admin: {
        description:
          'The public address of the thesis, project or paper (https://...). Leave empty if there is none.',
      },
    },
  ],
}

/** Paragraphs of plain text, in the order they are shown. */
export const paragraphsField = (name: string, label: string, max: number): ArrayField => ({
  name,
  label,
  type: 'array',
  maxRows: max,
  labels: { singular: 'Paragraph', plural: 'Paragraphs' },
  admin: { description: `Plain paragraphs, up to ${max}.`, initCollapsed: true },
  fields: [paragraph('text', { label: 'Paragraph', maxLength: 900 })],
})

/**
 * The statistics bar under the hero of a department or programme page (slice 3br): a figure and a label beside an icon.
 * Left empty, the page shows its automatic figures (the number of programmes, the duration, laboratories and research
 * areas on a department page; years, semesters, courses and tracks on a programme page).
 */
export const statsField: ArrayField = {
  name: 'stats',
  label: 'Statistics bar',
  type: 'array',
  maxRows: 5,
  labels: { singular: 'Statistic', plural: 'Statistics' },
  admin: {
    description:
      'The figures in the bar under the top picture, up to 5. Each has an icon, a figure and a label, for example "5" and "degree programmes". Leave empty to show the automatic figures.',
    initCollapsed: true,
  },
  fields: [
    iconField,
    line('value', {
      label: 'Figure',
      maxLength: 16,
      description: 'The big text, for example 5, 4 years or 80+.',
    }),
    line('label', {
      label: 'Label',
      maxLength: 40,
      description: 'The words under the figure, for example "degree programmes".',
    }),
  ],
}

/**
 * The head of department as the department page shows them (slice 3br): the card beside "About" and the
 * "Head of Department (HoD)" card in the Faculty section both read this one group. A part left empty keeps
 * the standard text or portrait.
 */
export const headCardField: GroupField = {
  name: 'headCard',
  label: 'Head of department card',
  type: 'group',
  admin: {
    description:
      'The head’s portrait and details, shown in the card beside About and in the Faculty section. Leave a part empty to keep the standard one.',
  },
  fields: [
    line('name', { label: 'Name', maxLength: 80 }),
    line('roleLabel', {
      label: 'Role tag',
      maxLength: 60,
      description: 'The small tag over the name. Standard: "Head of Department (HoD)".',
    }),
    line('title', {
      label: 'Title',
      maxLength: 100,
      description: 'For example "Professor and Chairman".',
    }),
    pictureField(
      'photo',
      'Portrait',
      'A portrait, about 4:5. Use the head’s own photograph, with their consent. It needs alt text in the media library.',
    ),
    {
      name: 'qualifications',
      label: 'Qualifications and experience',
      type: 'array',
      dbName: 'department_head_quals',
      maxRows: 8,
      labels: { singular: 'Line', plural: 'Lines' },
      admin: {
        description: 'One line each, shown as bullets, for example a degree and where it was earned. Up to 8.',
        initCollapsed: true,
      },
      fields: [line('text', { label: 'Line', maxLength: 160 })],
    },
  ],
}

/**
 * The programme coordinators and faculty members of a department page (slice 3bs). When the list has rows it replaces the
 * coordinators and members written in code; the head stays in the head card. A coordinator's programmes are chosen from the
 * programmes of this department, and the check is made on the server (overrideAccess) so a head can save without being able to
 * read every draft record.
 */
export const teamField: ArrayField = {
  name: 'team',
  label: 'Coordinators and faculty',
  type: 'array',
  dbName: 'department_team',
  maxRows: 24,
  labels: { singular: 'Person', plural: 'People' },
  admin: {
    description:
      'The programme coordinators and faculty members shown under Faculty, up to 24. The head of department is edited in the Head of department card. Leave empty to keep the standard list.',
    initCollapsed: true,
  },
  fields: [
    {
      name: 'role',
      label: 'Role',
      type: 'select',
      required: true,
      defaultValue: 'member',
      options: [
        { label: 'Programme coordinator', value: 'coordinator' },
        { label: 'Faculty member', value: 'member' },
      ],
      admin: { description: 'Coordinators are shown first, with the programmes they coordinate.' },
    },
    line('name', { label: 'Name', maxLength: 80 }),
    line('roleLabel', {
      label: 'Role tag',
      maxLength: 60,
      description: 'The small tag over the name. Standard: "Coordinator" or "Faculty".',
    }),
    line('title', { label: 'Title', maxLength: 100, description: 'For example "Assistant Professor".' }),
    pictureField(
      'photo',
      'Portrait',
      'A portrait, about 4:5, with the person’s consent. It needs alt text in the media library.',
    ),
    shortListField('qualifications', 'Qualifications', 'One line each, up to 6.', { max: 6, maxLength: 160 }),
    {
      name: 'coordinates',
      label: 'Programmes coordinated',
      type: 'relationship',
      relationTo: 'programmes',
      hasMany: true,
      maxRows: 6,
      admin: {
        description: 'For a coordinator: the programmes of this department they coordinate.',
        condition: (_data, siblingData) => siblingData?.role === 'coordinator',
      },
      validate: async (value, { req, id }) => {
        const ids = (Array.isArray(value) ? (value as unknown[]) : value == null ? [] : [value as unknown])
          .map((v) => (v && typeof v === 'object' ? (v as { id?: unknown }).id : v))
          .filter((v): v is number | string => typeof v === 'number' || typeof v === 'string')
        if (ids.length === 0 || id == null) return true
        const found = await req.payload.find({
          collection: 'programmes',
          where: { and: [{ id: { in: ids } }, { department: { equals: id } }] },
          limit: 0,
          depth: 0,
          overrideAccess: true,
          pagination: false,
        })
        return found.totalDocs === ids.length || 'Choose programmes of this department only.'
      },
    },
  ],
}
