'use client'

import { SelectField, useAuth, useField } from '@payloadcms/ui'
import type { SelectFieldClientComponent } from 'payload'
import React from 'react'

import { roleChoices } from '../../governance/roleChoices'

/**
 * The Role box on the account form (slice 3bc): Payload's own select, with the list of roles cut to what this
 * person may give (see governance/roleChoices.ts). It stores nothing itself and changes no rule; the limits
 * stay in the Users hooks and teamAccess.ts.
 */
export const RoleField: SelectFieldClientComponent = (props) => {
  const { user } = useAuth()
  const { value } = useField<string>({ path: props.path ?? 'role' })
  const options = Array.isArray(props.field.options) ? props.field.options : []
  const field = { ...props.field, options: roleChoices(options as never[], user as { role?: string } | null, value) }
  return <SelectField {...props} field={field as typeof props.field} />
}

export default RoleField
