/**
 * The accounts board (slice 3av): who holds which page.
 * - The platform admin sees every department with its head(s), or "no head yet", and a button that opens the
 *   new-account form already filled in for that department.
 * - A head of department sees each programme of their department with its coordinator(s), or "no coordinator yet",
 *   and the same kind of button for a coordinator.
 *
 * Departments and programmes are read with the person's own access. People are read with a narrow server read
 * (name and email only) limited to the pages in question: a coordinator created without an office would not show
 * in a head's Users list, and the head must still see that the programme has one.
 */

import type { Payload, Where } from 'payload'

import { createAccountHref, type Id } from './accounts'
import { actorFromUser, normalizeOffice } from './roles'

export interface PersonRef {
  id: Id
  name: string
  email: string
}

export interface HeadRow {
  departmentId: Id
  name: string
  published: boolean
  href: string
  heads: PersonRef[]
  programmes: number
  coordinators: number
  createHref: string
}

export interface CoordinatorRow {
  programmeId: Id
  name: string
  departmentName: string
  href: string
  coordinators: PersonRef[]
  createHref: string
}

type UserLike = { id: string | number; role?: unknown; collection?: string }
type Doc = Record<string, unknown> & {
  id: Id
  name?: unknown
  email?: unknown
  governance?: { ownerOffice?: unknown }
}

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const officeOf = (d: Doc): string => normalizeOffice(d.governance?.ownerOffice)
const idKey = (v: unknown): string | null => {
  if (typeof v === 'string' || typeof v === 'number') return String(v)
  if (typeof v === 'object' && v !== null && 'id' in v) return idKey((v as { id: unknown }).id)
  return null
}
const person = (d: Doc): PersonRef => ({
  id: d.id,
  name: text(d.name) || text(d.email),
  email: text(d.email),
})
const byName = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name)

/** Platform admin only: every department with its head(s). */
export async function loadHeadRoster(payload: Payload, user: UserLike): Promise<HeadRow[]> {
  const actor = actorFromUser(user as never)
  if (actor.kind !== 'user' || actor.role !== 'platformAdmin') return []
  const admin = payload.config.routes?.admin ?? '/admin'
  const as = { user: { ...user, collection: 'users' } as never, overrideAccess: false }
  try {
    const [departments, live, programmes, heads, editors] = await Promise.all([
      payload.find({ collection: 'departments', draft: true, depth: 0, limit: 500, pagination: false, select: { name: true, governance: true }, ...as }),
      payload.find({ collection: 'departments', where: { _status: { equals: 'published' } }, draft: false, depth: 0, limit: 500, pagination: false, select: { name: true }, ...as }),
      payload.find({ collection: 'programmes', draft: true, depth: 0, limit: 2000, pagination: false, select: { department: true }, ...as }),
      payload.find({ collection: 'users', where: { role: { equals: 'approver' } }, depth: 0, limit: 2000, pagination: false, select: { name: true, email: true, offices: true }, ...as }),
      payload.find({ collection: 'users', where: { role: { equals: 'editor' } }, depth: 0, limit: 2000, pagination: false, select: { programmes: true }, ...as }),
    ])
    const published = new Set(live.docs.map((d) => String((d as Doc).id)))
    const deptOfProgramme = new Map<string, string>()
    const programmeCount = new Map<string, number>()
    for (const p of programmes.docs as unknown as Doc[]) {
      const dep = idKey(p.department)
      if (!dep) continue
      deptOfProgramme.set(String(p.id), dep)
      programmeCount.set(dep, (programmeCount.get(dep) ?? 0) + 1)
    }
    const coordinators = new Map<string, number>()
    for (const e of editors.docs as unknown as (Doc & { programmes?: unknown })[]) {
      const seen = new Set<string>()
      for (const p of Array.isArray(e.programmes) ? e.programmes : []) {
        const dep = deptOfProgramme.get(idKey(p) ?? '')
        if (dep) seen.add(dep)
      }
      for (const dep of seen) coordinators.set(dep, (coordinators.get(dep) ?? 0) + 1)
    }
    const headDocs = heads.docs as unknown as (Doc & { offices?: unknown })[]
    return (departments.docs as unknown as Doc[])
      .map((d) => {
        const office = officeOf(d)
        const id = String(d.id)
        return {
          departmentId: d.id,
          name: text(d.name) || `Untitled (#${d.id})`,
          published: published.has(id),
          href: `${admin}/collections/departments/${d.id}`,
          heads: headDocs
            .filter((h) => office !== '' && Array.isArray(h.offices) && h.offices.map(normalizeOffice).includes(office))
            .map(person)
            .sort(byName),
          programmes: programmeCount.get(id) ?? 0,
          coordinators: coordinators.get(id) ?? 0,
          createHref: createAccountHref(admin, 'head', d.id),
        }
      })
      .sort(byName)
  } catch (e) {
    payload.logger.error({ err: e }, 'head roster query failed')
    return []
  }
}

/** A head of department: each programme of their department with its coordinator(s). The platform admin: every programme. */
export async function loadCoordinatorRoster(
  payload: Payload,
  user: UserLike,
): Promise<CoordinatorRow[]> {
  const actor = actorFromUser(user as never)
  if (actor.kind !== 'user') return []
  const isAdmin = actor.role === 'platformAdmin'
  if (!isAdmin && (actor.role !== 'approver' || actor.offices.length === 0)) return []
  const admin = payload.config.routes?.admin ?? '/admin'
  const as = { user: { ...user, collection: 'users' } as never, overrideAccess: false }
  // A head sees the programmes of their own department; the platform admin sees every programme (slice 3bc).
  const mine: Where | undefined = isAdmin ? undefined : { 'governance.ownerOffice': { in: actor.offices } }
  try {
    const [departments, programmes] = await Promise.all([
      payload.find({ collection: 'departments', ...(mine ? { where: mine } : {}), draft: true, depth: 0, limit: 500, pagination: false, select: { name: true }, ...as }),
      payload.find({ collection: 'programmes', ...(mine ? { where: mine } : {}), draft: true, depth: 0, limit: 2000, pagination: false, select: { name: true, department: true }, ...as }),
    ])
    const deptName = new Map(
      (departments.docs as unknown as Doc[]).map((d) => [String(d.id), text(d.name)]),
    )
    const rows = programmes.docs as unknown as (Doc & { department?: unknown })[]
    const ids = rows.map((p) => p.id)
    const editors =
      ids.length === 0
        ? { docs: [] }
        : await payload.find({
            collection: 'users',
            where: { and: [{ role: { equals: 'editor' } }, { programmes: { in: ids } }] },
            depth: 0,
            limit: 2000,
            pagination: false,
            select: { name: true, email: true, programmes: true },
            overrideAccess: true,
          })
    const editorDocs = editors.docs as unknown as (Doc & { programmes?: unknown })[]
    return rows
      .map((p) => ({
        programmeId: p.id,
        name: text(p.name) || `Untitled (#${p.id})`,
        departmentName: deptName.get(idKey(p.department) ?? '') ?? '',
        href: `${admin}/collections/programmes/${p.id}`,
        coordinators: editorDocs
          .filter((e) => (Array.isArray(e.programmes) ? e.programmes : []).some((x) => idKey(x) === String(p.id)))
          .map(person)
          .sort(byName),
        createHref: createAccountHref(admin, 'coordinator', p.id),
      }))
      .sort(byName)
  } catch (e) {
    payload.logger.error({ err: e }, 'coordinator roster query failed')
    return []
  }
}
