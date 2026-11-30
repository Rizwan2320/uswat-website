import type { CollectionBeforeValidateHook, Field } from 'payload'

import { actorFromUser } from '../../governance/roles'

/**
 * Which department or programme a news item, notice or event belongs to (slice 3au). The department page lists the
 * items linked to its department; a programme page lists those linked to the programme and to its department.
 * Both are optional: an item with neither is university-wide.
 */
export const departmentLinkField = (description?: string): Field => ({
  name: 'department',
  label: 'Department',
  type: 'relationship',
  relationTo: 'departments',
  index: true,
  admin: {
    position: 'sidebar',
    description:
      description ??
      'Set this when the item belongs to one department, so it shows on that department’s page. Filled in for you when you are a head of department or a programme coordinator. Leave empty for university-wide items.',
  },
})

export const programmeLinkField: Field = {
  name: 'programme',
  label: 'Programme',
  type: 'relationship',
  relationTo: 'programmes',
  index: true,
  admin: {
    position: 'sidebar',
    description:
      'Set this when the item is about one programme, so it shows on that programme’s page. Filled in for you when you coordinate one programme.',
  },
}

const empty = (v: unknown) => v === undefined || v === null || v === ''
const asId = (v: unknown): string | number | null => {
  if (typeof v === 'number') return v
  if (typeof v === 'string' && v !== '') return /^\d+$/.test(v) ? Number(v) : v
  if (v && typeof v === 'object' && 'id' in v) return asId((v as { id: unknown }).id)
  return null
}

/**
 * When a head of department or a programme coordinator starts an item, link it to their own department (or programme)
 * so it reaches their page without a step they could forget. Only on create, only when the field is empty, and only when
 * the choice is unambiguous (one programme; one department owned by their office). A failure never blocks the save.
 */
export const fillAcademicLinks: CollectionBeforeValidateHook = async ({ data, req, operation }) => {
  if (operation !== 'create' || !data || !req.user) return data
  const actor = actorFromUser(req.user as never)
  if (actor.kind !== 'user') return data
  const out: Record<string, unknown> = { ...data }
  try {
    if (actor.role === 'editor' && (actor.programmes?.length ?? 0) === 1 && empty(out.programme)) {
      out.programme = asId(actor.programmes![0])
    }
    if (empty(out.department)) {
      const programmeId = asId(out.programme)
      if (actor.role === 'editor' && programmeId !== null) {
        const p = (await req.payload.findByID({
          collection: 'programmes',
          id: programmeId,
          depth: 0,
          draft: true,
          overrideAccess: true,
          select: { department: true },
          req,
        })) as { department?: unknown }
        const dep = asId(p.department)
        if (dep !== null) out.department = dep
      } else if (actor.role === 'approver' && actor.offices.length > 0) {
        const res = await req.payload.find({
          collection: 'departments',
          where: { 'governance.ownerOffice': { in: actor.offices } },
          depth: 0,
          draft: true,
          limit: 2,
          pagination: false,
          overrideAccess: true,
          select: { name: true },
          req,
        })
        if (res.docs.length === 1) out.department = res.docs[0]!.id
      }
    }
  } catch (e) {
    req.payload.logger.warn({ err: e }, 'could not fill the department or programme link')
  }
  return out
}
