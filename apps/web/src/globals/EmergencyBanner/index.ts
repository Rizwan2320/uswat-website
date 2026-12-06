import type { Access, GlobalConfig } from 'payload'

import { bannerHidden } from '../../governance/adminMenu'
import {
  BANNER_KIND_LABELS,
  BANNER_KINDS,
  BANNER_LIMITS,
  bannerLinkValidate,
} from '../../governance/emergencyBanner'
import { HOME_READ_ROLES } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'
import { bannerAfterChange, bannerBeforeChange, bannerBeforeOperation } from './hooks'

/** Staff and auditors may read drafts; everyone else gets the published version only (same rule as the home page). */
const readBanner: Access = ({ req }) => {
  const actor = actorFromRequest(req)
  if (actor.kind === 'user' && (HOME_READ_ROLES as readonly string[]).includes(actor.role)) return true
  return { _status: { equals: 'published' } }
}

/**
 * A notice above the top bar of every page (plan 5.4). Its own global, so publishing it never publishes
 * unfinished home page edits. Drafts may be incomplete; the rules in governance/emergencyBanner.ts apply when it
 * is published, by approvers and above. Off by default: nothing is drawn until someone switches it on and publishes.
 */
export const EmergencyBanner: GlobalConfig = {
  slug: 'emergency-banner',
  label: 'Emergency banner',
  admin: {
    // No group: the built-in "Globals" section, with the header and footer (slice 3bn).
    hidden: bannerHidden,
    description:
      'A notice shown above the top bar of every page, for closures, security alerts and other urgent news. Switch it on, write the message and publish; to take it down, switch it off and publish again. Only an approver, site manager or platform admin can publish.',
  },
  access: { read: readBanner },
  versions: { max: 50, drafts: true },
  hooks: {
    beforeOperation: [bannerBeforeOperation],
    beforeChange: [bannerBeforeChange],
    afterChange: [bannerAfterChange],
  },
  fields: [
    {
      name: 'active',
      label: 'Show the banner',
      type: 'checkbox',
      defaultValue: false,
      admin: { description: 'Off by default. The banner shows on every page once this is on and the change is published.' },
    },
    {
      name: 'kind',
      label: 'Kind',
      type: 'select',
      defaultValue: 'warning',
      options: BANNER_KINDS.map((value) => ({ value, label: BANNER_KIND_LABELS[value] })),
      admin: {
        description:
          'Notice is green, Warning is gold, Emergency is maroon. The word also appears on the banner. Colours are fixed so that a banner always reads the same way.',
      },
    },
    {
      name: 'heading',
      label: 'Headline',
      type: 'text',
      maxLength: BANNER_LIMITS.heading,
      admin: { description: 'Optional, in bold before the message. For example: Campus closed tomorrow.' },
    },
    {
      name: 'message',
      label: 'Message',
      type: 'textarea',
      maxLength: BANNER_LIMITS.message,
      admin: { description: 'Required to publish while the banner is on. Keep it to a sentence or two.' },
    },
    {
      name: 'linkLabel',
      label: 'Button text',
      type: 'text',
      maxLength: BANNER_LIMITS.linkLabel,
      admin: { description: 'Optional. For example: Read the notice.' },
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
      name: 'showUntil',
      label: 'Hide it after',
      type: 'date',
      admin: {
        date: { pickerAppearance: 'dayAndTime' },
        description:
          'Optional. The banner hides itself after this time without anyone publishing again. Leave empty to keep it until you switch it off.',
      },
    },
  ],
}
