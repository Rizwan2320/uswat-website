/**
 * The Registrar's Departments screen and the head's "My department" page (FP-24). Free of Next and PostgreSQL.
 * The actor comes from the session only; the request carries a department key, a person and a role.
 */
import type { DepartmentRef, DepartmentRow, DepartmentStore, Member, RoleKind } from './types'

export type Actor = { id: string; fresh: boolean; hasPasskey?: boolean }
type Gate = { ok: false; error: 'session' | 'unavailable' }
export type OverviewResult = { ok: true; departments: DepartmentRow[]; unlisted: number } | Gate
export type DetailResult = { ok: true; department: DepartmentRef; people: Member[] } | Gate
export type MineResult = { ok: true; name: string; sample: boolean; people: Member[] } | Gate
export type RoleResult = { ok: true } | Gate | { ok: false; error: 'fresh' | 'invalid' | 'not-active' | 'no-department' | 'unchanged' }

export function createDepartmentsService(deps: { store: DepartmentStore; getActor: () => Promise<Actor | null>; now?: () => number }) {
  const now = deps.now ?? Date.now
  async function registrar(): Promise<Actor | Gate> {
    const me = await deps.getActor()
    if (!me) return { ok: false, error: 'session' }
    if (me.hasPasskey === false || !(await deps.store.isVerifier(me.id))) return { ok: false, error: 'unavailable' }
    return me
  }
  return {
    async overview(): Promise<OverviewResult> {
      const me = await registrar()
      if ('ok' in me) return me
      return { ok: true, ...(await deps.store.overview()) }
    },
    /** Listed departments with whether each has an active head, for the person form and the invite form. */
    async options(): Promise<{ ok: true; options: { name: string; sample: boolean; hasHead: boolean }[] } | Gate> {
      const me = await registrar()
      if ('ok' in me) return me
      return { ok: true, options: await deps.store.options() }
    },
    async detail(key: unknown): Promise<DetailResult> {
      const me = await registrar()
      if ('ok' in me) return me
      const d = typeof key === 'string' ? await deps.store.members(key) : null
      return d ? { ok: true, ...d } : { ok: false, error: 'unavailable' }
    },
    /** The head's own department. Not for a Registrar who is not also a head. */
    async mine(): Promise<MineResult> {
      const me = await deps.getActor()
      if (!me) return { ok: false, error: 'session' }
      const d = await deps.store.membersOfHead(me.id)
      return d ? { ok: true, name: d.name, sample: d.department?.sample ?? false, people: d.people } : { ok: false, error: 'unavailable' }
    },
    async setRole(input: unknown): Promise<RoleResult> {
      const me = await registrar()
      if ('ok' in me) return me
      const o = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
      const role = o.role === 'head' || o.role === 'reviewer' ? (o.role as RoleKind) : null
      if (!role || typeof o.subjectId !== 'string' || typeof o.grant !== 'boolean') return { ok: false, error: 'invalid' }
      if (!me.fresh) return { ok: false, error: 'fresh' }
      const r = await deps.store.setRole(me.id, { subjectId: o.subjectId, role, grant: o.grant }, now())
      if (r === 'ok') return { ok: true }
      if (r === 'forbidden') return { ok: false, error: 'unavailable' }
      return { ok: false, error: r }
    },
  }
}
