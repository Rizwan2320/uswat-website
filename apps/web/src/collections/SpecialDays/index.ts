import type { Access, CollectionConfig, Field } from 'payload'

import { specialDaysHidden } from '../../governance/adminMenu'
import { bannerLinkValidate } from '../../governance/emergencyBanner'
import { HOME_READ_ROLES } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'
import {
  LOGO_STYLE_LABELS,
  LOGO_STYLES,
  SPECIAL_LEVEL_LABELS,
  SPECIAL_LEVELS,
  SPECIAL_LIMITS,
  SPECIAL_THEME_LABELS,
  SPECIAL_THEMES,
} from '../../governance/specialDays'
import {
  specialDayAfterChange,
  specialDayAfterDelete,
  specialDayBeforeChange,
  specialDayBeforeOperation,
} from './hooks'

/** Staff and auditors may read drafts; everyone else gets the published version only (same rule as the banner). */
const readSpecialDays: Access = ({ req }) => {
  const actor = actorFromRequest(req)
  if (actor.kind === 'user' && (HOME_READ_ROLES as readonly string[]).includes(actor.role)) return true
  return { _status: { equals: 'published' } }
}

const yearly = (_: unknown, sibling: { repeats?: boolean }) => Boolean(sibling?.repeats)
const oneOff = (_: unknown, sibling: { repeats?: boolean }) => !sibling?.repeats
const customLogo = (_: unknown, sibling: { logoStyle?: string }) => sibling?.logoStyle === 'custom'
const isSplash = (_: unknown, s: { level?: string; popupEnabled?: boolean }) => s?.level === 'major' && Boolean(s?.popupEnabled)
const isMajor = (_: unknown, sibling: { level?: string }) => sibling?.level === 'major'

const fields: Field[] = [
  {
    name: 'title',
    label: 'Name of the day',
    type: 'text',
    required: true,
    admin: { description: 'For staff only, to find it in the list. For example: Independence Day.' },
  },
  {
    name: 'level',
    label: 'Level',
    type: 'select',
    required: true,
    defaultValue: 'standard',
    options: SPECIAL_LEVELS.map((value) => ({ value, label: SPECIAL_LEVEL_LABELS[value] })),
    admin: {
      description:
        'Major: greeting slide first, a ribbon, an optional full-screen greeting and a footer line. Standard: one greeting slide. Quiet: a calm message and a muted look with nothing festive; it wins if it overlaps another day.',
    },
  },
  {
    name: 'repeats',
    label: 'Repeats every year on this date',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      description:
        'Switch on for a fixed date such as 14 August. Leave off for a day that moves, such as Eid: enter its own start and end instead.',
    },
  },
  {
    type: 'row',
    fields: [
      {
        name: 'month',
        label: 'Month (1 to 12)',
        type: 'number',
        min: 1,
        max: 12,
        admin: { condition: yearly, width: '33%' },
      },
      {
        name: 'day',
        label: 'Day of the month',
        type: 'number',
        min: 1,
        max: 31,
        admin: { condition: yearly, width: '33%' },
      },
      {
        name: 'lengthDays',
        label: 'Number of days',
        type: 'number',
        min: 1,
        max: SPECIAL_LIMITS.lengthDays,
        defaultValue: 1,
        admin: { condition: yearly, width: '33%', description: 'How many days it runs, starting on that date.' },
      },
    ],
  },
  {
    type: 'row',
    fields: [
      {
        name: 'startsAt',
        label: 'Starts',
        type: 'date',
        admin: { condition: oneOff, date: { pickerAppearance: 'dayAndTime' }, width: '50%', description: 'Pakistan time.' },
      },
      {
        name: 'endsAt',
        label: 'Ends',
        type: 'date',
        admin: {
          condition: oneOff,
          date: { pickerAppearance: 'dayAndTime' },
          width: '50%',
          description: 'The day goes back to normal by itself after this time.',
        },
      },
    ],
  },
  {
    name: 'tentative',
    label: 'Tentative (waiting for the moon sighting or an official announcement)',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      condition: oneOff,
      description:
        'Tick it while the date is not confirmed, and untick it when it is. Staff see this in the list; visitors are not told.',
    },
  },
  {
    name: 'headline',
    label: 'Greeting headline',
    type: 'text',
    maxLength: SPECIAL_LIMITS.headline,
    admin: { description: 'Required to publish. For example: Happy Independence Day.' },
  },
  {
    name: 'message',
    label: 'Greeting message',
    type: 'textarea',
    maxLength: SPECIAL_LIMITS.message,
    admin: { description: 'Required to publish. One or two sentences, shown on the greeting slide.' },
  },
  {
    name: 'photo',
    label: 'Greeting picture',
    type: 'upload',
    relationTo: 'media',
    admin: { description: 'Optional. Without one the slide is plain navy with the greeting. Quiet days ignore festive pictures: choose a calm one.' },
  },
  {
    name: 'theme',
    label: 'Festive look',
    type: 'select',
    defaultValue: 'none',
    options: SPECIAL_THEMES.map((value) => ({ value, label: SPECIAL_THEME_LABELS[value] })),
    admin: {
      description:
        'Optional decoration on the greeting slide and the ribbon: lanterns, bunting, sparkles and so on. Quiet days ignore it and stay plain.',
    },
  },
  {
    name: 'logoStyle',
    label: 'University crest in the top bar',
    type: 'select',
    defaultValue: 'none',
    options: LOGO_STYLES.map((value) => ({ value, label: LOGO_STYLE_LABELS[value] })),
    admin: {
      description:
        'The official crest is never edited. A badge sits beside it for the day (a quiet day gets a black mourning ribbon). A special logo picture replaces it for the day only.',
    },
  },
  {
    name: 'logoImage',
    label: 'Special logo picture',
    type: 'upload',
    relationTo: 'media',
    admin: { condition: customLogo, description: 'Square or round, on a transparent or plain background. Used instead of the crest while the day lasts.' },
  },
  {
    name: 'ribbonText',
    label: 'Ribbon text',
    type: 'text',
    maxLength: SPECIAL_LIMITS.ribbon,
    admin: {
      description:
        'The thin line under the top bar. Required for Major and Quiet days; for a Standard day, leave empty to show no ribbon.',
    },
  },
  {
    name: 'linkLabel',
    label: 'Button text',
    type: 'text',
    maxLength: SPECIAL_LIMITS.linkLabel,
    admin: { description: 'Optional. For example: Read the message.' },
  },
  {
    name: 'linkUrl',
    label: 'Button link',
    type: 'text',
    maxLength: 500,
    validate: bannerLinkValidate,
    admin: { description: 'A page on this site (/…) or an address (https://…). Needed if there is button text.' },
  },
  {
    name: 'newsPost',
    label: 'Related news post',
    type: 'relationship',
    relationTo: 'posts',
    admin: { description: 'Optional. When there is no button link, the slide links to this news post.' },
  },
  {
    name: 'popupEnabled',
    label: 'Full-screen greeting when the site opens (Major days only)',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      condition: isMajor,
      description:
        'A picture covers the whole screen for a few seconds, then fades away by itself. Shown once to each visitor on their first visit during the day; a Skip button is always there.',
    },
  },
  {
    name: 'splashImage',
    label: 'Full-screen picture',
    type: 'upload',
    relationTo: 'media',
    admin: {
      condition: isSplash,
      description:
        'Design it with the greeting written on it, wide (16:9, for example 1920 by 1080), keeping the words near the centre. On a phone the picture is shown whole over a soft blurred copy of itself, so nothing is cut off. Leave empty to show the title and message below on a plain, decorated screen.',
    },
  },
  {
    name: 'splashSeconds',
    label: 'Seconds on screen',
    type: 'number',
    defaultValue: SPECIAL_LIMITS.splashDefault,
    min: SPECIAL_LIMITS.splashMin,
    max: SPECIAL_LIMITS.splashMax,
    admin: { condition: isSplash, step: 1, description: 'Between 3 and 10. Five is a good length.' },
  },
  {
    name: 'popupTitle',
    label: 'Full-screen title (and the picture\'s description for screen readers)',
    type: 'text',
    maxLength: SPECIAL_LIMITS.popupTitle,
    admin: { condition: isSplash },
  },
  {
    name: 'popupMessage',
    label: 'Full-screen message (used when there is no picture)',
    type: 'textarea',
    maxLength: SPECIAL_LIMITS.popupMessage,
    admin: { condition: isSplash },
  },
  {
    name: 'greetingOnly',
    label: 'Hide the normal slider pictures for the day',
    type: 'checkbox',
    defaultValue: false,
    admin: {
      description:
        'Switch on to show only the greeting in the hero for the day (the normal slides come back by themselves when the day ends). Leave off to keep the normal slides after the greeting.',
    },
  },
  {
    name: 'footerLine',
    label: 'Footer line (Major days only)',
    type: 'text',
    maxLength: SPECIAL_LIMITS.footerLine,
    admin: { condition: isMajor, description: 'One short line at the bottom of every page during the day.' },
  },
]

/**
 * Special days (owner request 2026-11-29): greetings and solemn notes that sit on top of the normal site for a short time,
 * then go away by themselves. Nothing is drawn unless a day is published and today falls inside its dates (Pakistan time).
 * Editors save drafts; approvers and above publish, as for the emergency banner and the home page. The rules are in
 * governance/specialDays.ts; the site layer reads only published days.
 */
export const SpecialDays: CollectionConfig = {
  slug: 'special-days',
  labels: { singular: 'Special day', plural: 'Special days' },
  admin: {
    group: 'Whole Site',
    useAsTitle: 'title',
    defaultColumns: ['title', 'level', 'repeats', 'tentative', '_status', 'updatedAt'],
    hidden: specialDaysHidden,
    description:
      'Greetings for national and religious days, and calm notes for solemn ones. They show on the site only between their dates and then go away by themselves.',
  },
  access: { read: readSpecialDays },
  versions: { maxPerDoc: 25, drafts: true },
  hooks: {
    beforeOperation: [specialDayBeforeOperation],
    beforeChange: [specialDayBeforeChange],
    afterChange: [specialDayAfterChange],
    afterDelete: [specialDayAfterDelete],
  },
  fields,
}
