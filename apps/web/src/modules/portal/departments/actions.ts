'use server'
import type { RoleResult } from './service'
import { departmentsService } from './wiring'

/** The Registrar is taken from the session; the request carries only a person, a role and whether to give or take it. */
export async function setDepartmentRole(input: unknown): Promise<RoleResult> {
  return departmentsService('/portal/registrar').setRole(input)
}
