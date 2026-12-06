import type { Field } from 'payload'

import { colourValidate } from '../governance/homeContent'

/**
 * One colour setting: a swatch, a hex box and a "Use the standard colour" button (admin/ColourPicker). Shared by the home
 * page and by the department, programme and office pages (slice 3bp), so they look and behave the same.
 */
export const colourField = (name: string, label: string, standard: string, description: string): Field => ({
  name,
  label,
  type: 'text',
  validate: colourValidate,
  admin: {
    description,
    components: {
      Field: { path: '@/admin/ColourPicker', clientProps: { standard, label, description } },
    },
  },
})
