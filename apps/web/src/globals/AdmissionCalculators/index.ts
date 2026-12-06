import type { Access, GlobalConfig } from 'payload'

import { bannerHidden } from '../../governance/adminMenu'
import { CALC_LIMITS } from '../../governance/calculators'
import { HOME_READ_ROLES } from '../../governance/homeContent'
import { actorFromRequest } from '../../governance/roles'
import { calculatorsAfterChange, calculatorsBeforeChange, calculatorsBeforeOperation } from './hooks'

/** Staff and auditors may read drafts; everyone else gets the published version only (same rule as the admissions contact). */
const readCalculators: Access = ({ req }) => {
  const actor = actorFromRequest(req)
  if (actor.kind === 'user' && (HOME_READ_ROLES as readonly string[]).includes(actor.role)) return true
  return { _status: { equals: 'published' } }
}

const money = (name: string, label: string, description: string) =>
  ({ name, label, type: 'number' as const, required: true, min: 0, max: CALC_LIMITS.amount, defaultValue: 0, admin: { description, step: 1 } })

/**
 * The numbers behind the merit and fee calculators on /admissions/calculators. Its own global, so publishing it never
 * publishes unfinished home page edits. Empty lists mean "show the Sample numbers". A list is shown as official only with
 * its source address and date; otherwise the page keeps its Sample label (plan rule 3: no invented facts).
 */
export const AdmissionCalculators: GlobalConfig = {
  slug: 'admission-calculators',
  label: 'Admission calculators',
  admin: {
    group: 'Admissions',
    hidden: bannerHidden,
    description:
      'The numbers behind the merit and fee calculators. Leave a list empty to show the Sample numbers. Type the official numbers only when the Admissions office has confirmed them, switch "official" on and give the source address and date; until then the page labels every result Sample. Only an approver, site manager or platform admin can publish.',
  },
  access: { read: readCalculators },
  versions: { max: 50, drafts: true },
  hooks: {
    beforeOperation: [calculatorsBeforeOperation],
    beforeChange: [calculatorsBeforeChange],
    afterChange: [calculatorsAfterChange],
  },
  fields: [
    {
      type: 'collapsible',
      label: 'Merit formula',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'meritParts',
          label: 'Parts of the merit formula',
          type: 'array',
          maxRows: CALC_LIMITS.parts,
          labels: { singular: 'Part', plural: 'Parts' },
          admin: { description: `Each part is one exam or test, for example Matric, Intermediate, Entry test. The shares of all the parts must add up to 100. Up to ${CALC_LIMITS.parts} parts.` },
          fields: [
            { name: 'label', label: 'Part', type: 'text', required: true, maxLength: CALC_LIMITS.label },
            {
              name: 'weight',
              label: 'Share (percent)',
              type: 'number',
              required: true,
              min: 0.01,
              max: 100,
              admin: { description: 'Share of the aggregate, in percent. For example 40 for forty percent.', step: 0.01 },
            },
          ],
        },
        {
          name: 'meritVerified',
          label: 'These are the official merit numbers',
          type: 'checkbox',
          defaultValue: false,
          admin: { description: 'Leave off while the numbers are placeholders: the page then shows a Sample label next to every merit result. Switch on only with the source address and date below.' },
        },
        {
          name: 'meritSource',
          label: 'Where the merit formula comes from',
          type: 'text',
          maxLength: CALC_LIMITS.source,
          admin: { description: 'Required when "official" is on: the web address (https://…) of the document that states the formula.' },
        },
        {
          name: 'meritVerifiedAt',
          label: 'Confirmed on',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayOnly' }, description: 'Required when "official" is on: the day the formula was confirmed.' },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Fee schedule',
      admin: { initCollapsed: false },
      fields: [
        {
          name: 'feeRows',
          label: 'Programmes and fees',
          type: 'array',
          maxRows: CALC_LIMITS.rows,
          labels: { singular: 'Programme fee', plural: 'Programme fees' },
          admin: { description: `One row for each programme or group of programmes with the same fees. Whole rupees. Up to ${CALC_LIMITS.rows} rows.` },
          fields: [
            { name: 'name', label: 'Programme', type: 'text', required: true, maxLength: CALC_LIMITS.name },
            {
              name: 'semesters',
              label: 'Semesters',
              type: 'number',
              required: true,
              min: 1,
              max: CALC_LIMITS.semesters,
              defaultValue: 8,
              admin: { description: 'How many semesters the programme has.', step: 1 },
            },
            money('admission', 'Admission fee (Rs)', 'Charged once, in the first semester.'),
            money('tuition', 'Tuition fee per semester (Rs)', 'Charged every semester.'),
            money('other', 'Other charges per semester (Rs)', 'Charged every semester: library, labs, exams and so on.'),
          ],
        },
        {
          name: 'feesVerified',
          label: 'These are the official fees',
          type: 'checkbox',
          defaultValue: false,
          admin: { description: 'Leave off while the fees are placeholders: the page then shows a Sample label next to every fee result. Switch on only with the source address and date below.' },
        },
        {
          name: 'feesSource',
          label: 'Where the fee schedule comes from',
          type: 'text',
          maxLength: CALC_LIMITS.source,
          admin: { description: 'Required when "official" is on: the web address (https://…) of the document that states the fees.' },
        },
        {
          name: 'feesVerifiedAt',
          label: 'Confirmed on',
          type: 'date',
          admin: { date: { pickerAppearance: 'dayOnly' }, description: 'Required when "official" is on: the day the fee schedule was confirmed.' },
        },
      ],
    },
  ],
}
