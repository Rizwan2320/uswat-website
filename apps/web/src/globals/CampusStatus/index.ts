import type { Access, GlobalConfig } from 'payload'

import { bannerHidden } from '../../governance/adminMenu'
import {
  CAMPUS_LIMITS,
  CAMPUS_STATUS_LABELS,
  CAMPUS_STATUSES,
  campusLinkValidate,
} from '../../governance/campusStatus'
import { HOME_READ_ROLES } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'
import { campusAfterChange, campusBeforeChange, campusBeforeOperation } from './hooks'

/** Staff and auditors may read drafts; everyone else gets the published version only (same rule as the banner). */
const readCampus: Access = ({ req }) => {
  const actor = actorFromRequest(req)
  if (actor.kind === 'user' && (HOME_READ_ROLES as readonly string[]).includes(actor.role)) return true
  return { _status: { equals: 'published' } }
}

/**
 * A calm everyday notice under the top of every page: closed, late start, classes online, exams, reduced services.
 * Its own global, so publishing it never publishes unfinished home page edits and it never needs the emergency banner.
 * "Open as usual" (the default) draws nothing; to clear a status, set it back to that and publish.
 */
export const CampusStatus: GlobalConfig = {
  slug: 'campus-status',
  label: 'Campus status',
  admin: {
    // No group: the built-in "Globals" section, with the header and footer (slice 3bn).
    hidden: bannerHidden,
    description:
      'A quick switch for what is happening on campus today: closed, late start, classes online, exams, reduced services. Choose the status, optionally add a sentence and an end time, and publish. To clear it, choose "Open as usual" and publish. For security alerts and urgent news use the Emergency banner. Only an approver, site manager or platform admin can publish.',
  },
  access: { read: readCampus },
  versions: { max: 50, drafts: true },
  hooks: {
    beforeOperation: [campusBeforeOperation],
    beforeChange: [campusBeforeChange],
    afterChange: [campusAfterChange],
  },
  fields: [
    {
      name: 'situation',
      label: 'Status',
      type: 'select',
      defaultValue: 'open',
      options: CAMPUS_STATUSES.map((value) => ({ value, label: CAMPUS_STATUS_LABELS[value] })),
      admin: {
        description:
          'Open as usual shows nothing. Any other choice shows a slim notice on every page once it is published. The status is always written as a word on the notice.',
      },
    },
    {
      name: 'message',
      label: 'Sentence',
      type: 'textarea',
      maxLength: CAMPUS_LIMITS.message,
      admin: {
        description:
          'Optional. One short sentence, for example the reason or what students should do. If you leave it empty, a plain sentence for the status is shown.',
      },
    },
    {
      name: 'startsAt',
      label: 'From',
      type: 'date',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description: 'Optional. The notice appears at this time (Pakistan time). Leave empty to show it as soon as it is published.',
      },
    },
    {
      name: 'endsAt',
      label: 'Until',
      type: 'date',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description:
          'Optional. The notice hides itself after this time without anyone publishing again, and says "Until …". Leave empty to keep it until you set the status back to Open as usual.',
      },
    },
    {
      name: 'linkLabel',
      label: 'Link text',
      type: 'text',
      maxLength: CAMPUS_LIMITS.linkLabel,
      admin: { description: 'Optional. For example: Read the notice.' },
    },
    {
      name: 'linkUrl',
      label: 'Link address',
      type: 'text',
      maxLength: 500,
      validate: campusLinkValidate,
      admin: { description: 'A page on this site (/…) or an address (https://…). Needed if there is link text.' },
    },
  ],
}
