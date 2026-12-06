import type { Access, GlobalConfig } from 'payload'

import { bannerHidden } from '../../governance/adminMenu'
import { CONTACT_LIMITS, contactNumberValidate, DEFAULT_GREETING } from '../../governance/admissionsContact'
import { HOME_READ_ROLES } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'
import { contactAfterChange, contactBeforeChange, contactBeforeOperation } from './hooks'

/** Staff and auditors may read drafts; everyone else gets the published version only (same rule as the banner). */
const readContact: Access = ({ req }) => {
  const actor = actorFromRequest(req)
  if (actor.kind === 'user' && (HOME_READ_ROLES as readonly string[]).includes(actor.role)) return true
  return { _status: { equals: 'published' } }
}

/**
 * The "Ask admissions" WhatsApp button on every page. Its own global, so publishing it never publishes unfinished home
 * page edits. With no number published the button is not drawn at all. To switch it off, clear the number and publish.
 */
export const AdmissionsContact: GlobalConfig = {
  slug: 'admissions-contact',
  label: 'Admissions contact',
  admin: {
    group: 'Admissions',
    hidden: bannerHidden,
    description:
      'The WhatsApp number behind the "Ask admissions" button that appears on every page. Enter the number the Admissions office confirmed, say where it was confirmed, and publish. To switch the button off, clear the number and publish. Only an approver, site manager or platform admin can publish.',
  },
  access: { read: readContact },
  versions: { max: 50, drafts: true },
  hooks: {
    beforeOperation: [contactBeforeOperation],
    beforeChange: [contactBeforeChange],
    afterChange: [contactAfterChange],
  },
  fields: [
    {
      name: 'whatsappNumber',
      label: 'WhatsApp number',
      type: 'text',
      maxLength: 30,
      validate: contactNumberValidate,
      admin: {
        description:
          'With its country code, for example +92 300 1234567, or a local mobile number, 0300 1234567. Leave empty to show no button. Use a number that people can really reach on WhatsApp.',
      },
    },
    {
      name: 'greeting',
      label: 'First message',
      type: 'textarea',
      maxLength: CONTACT_LIMITS.greeting,
      defaultValue: DEFAULT_GREETING,
      admin: { description: 'The message that is ready to send when the visitor opens WhatsApp. They can change it before sending.' },
    },
    {
      name: 'hours',
      label: 'When you reply',
      type: 'text',
      maxLength: CONTACT_LIMITS.hours,
      admin: { description: 'Optional. For example: We reply on working days, 9 am to 4 pm. Shown as the button\'s hint.' },
    },
    {
      name: 'source',
      label: 'Where the number was confirmed',
      type: 'text',
      maxLength: CONTACT_LIMITS.source,
      admin: { description: 'Required to publish a number. For example: Confirmed by the Admissions office, letter of 3 December 2026.' },
    },
    {
      name: 'verifiedAt',
      label: 'Confirmed on',
      type: 'date',
      admin: { date: { pickerAppearance: 'dayOnly' }, description: 'Required to publish a number. The day the number was confirmed.' },
    },
  ],
}
