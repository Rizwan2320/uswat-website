/**
 * The Registrar invites a person (FP-01, section 5.6). Free of Next and PostgreSQL. The Verifier comes from the session only.
 * The link is a secret: it is returned once in the result and never stored (only its hash is). When a mailer really sends the message,
 * the link is not returned at all.
 */
import { checkInvite, type InvitationRow, type InvitationStore } from '../../identity/invitations'
import type { LookupResult } from '../bridge/personLookup'
import type { DepartmentStore } from '../departments/types'
import { invitationMessage } from '../mail/invitation'
import type { Mailer } from '../mail/types'
import type { VerifierSession } from './service'

type Gate = { ok: false; error: 'session' | 'unavailable' }
export type InviteFieldError = 'record' | 'email' | 'name' | 'department'
export type InviteResult =
  | { ok: true; to: string; expiresAt: number; sent: true; noHead: boolean }
  | { ok: true; to: string; expiresAt: number; sent: false; subject: string; text: string; link: string; noHead: boolean }
  | Gate
  | { ok: false; error: 'fresh' | 'has-account' | 'claimed' | 'record-unknown' | 'record-other-department' | 'record-unchecked' }
  | { ok: false; error: 'invalid'; field: InviteFieldError }
export type InvitesResult = { ok: true; items: InvitationRow[] } | Gate
export type CancelResult = { ok: true } | Gate | { ok: false; error: 'fresh' | 'gone' }

/** Who is inviting: the Registrar's office (any department) or a head of department (only their own, FP-34, ADR-0035). */
type Scope = { kind: 'registrar' } | { kind: 'head'; department: string }

export function createInviteService(deps: {
  isVerifier: (userId: string) => Promise<boolean>
  /** The department a head heads, or null when the account is not a head. From the database, never from the request. */
  headDepartment?: (userId: string) => Promise<string | null>
  /** Asks the public site about a People page (FP-35). Only a head's invitation is checked; without it a head cannot invite. */
  people?: { lookup: (slug: string) => Promise<LookupResult> }
  getVerifier: () => Promise<VerifierSession | null>
  invitations: InvitationStore
  /** The department list: an invitation names a listed department, stored in its listed spelling. */
  departments: Pick<DepartmentStore, 'resolve' | 'options'>
  mailer: Mailer
  /** The portal's origin, from the environment. */
  origin: string
  now?: () => number
}) {
  const now = deps.now ?? Date.now
  async function gate(): Promise<(VerifierSession & { scope: Scope }) | Gate> {
    const me = await deps.getVerifier()
    if (!me) return { ok: false, error: 'session' }
    if (!me.hasPasskey) return { ok: false, error: 'unavailable' }
    if (await deps.isVerifier(me.id)) return { ...me, scope: { kind: 'registrar' } }
    const dept = deps.headDepartment ? await deps.headDepartment(me.id) : null
    if (dept) return { ...me, scope: { kind: 'head', department: dept } }
    return { ok: false, error: 'unavailable' }
  }
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  return {
    async list(): Promise<InvitesResult> {
      const me = await gate()
      if ('ok' in me) return me
      if (me.scope.kind === 'registrar') return { ok: true, items: await deps.invitations.recent(20, now()) }
      const own = me.scope.department
      return { ok: true, items: (await deps.invitations.recent(50, now())).filter((i) => same(i.department, own)).slice(0, 20) }
    },

    /** The listed departments for the invite form, each with whether it has an active head. */
    async departments(): Promise<{ ok: true; options: { name: string; sample: boolean; hasHead: boolean }[] } | Gate> {
      const me = await gate()
      if ('ok' in me) return me
      const all = await deps.departments.options()
      if (me.scope.kind === 'registrar') return { ok: true, options: all }
      const own = me.scope.department
      return { ok: true, options: all.filter((o) => same(o.name, own)) }
    },

    async invite(input: unknown): Promise<InviteResult> {
      const me = await gate()
      if ('ok' in me) return me
      const o = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>
      const checked = checkInvite({ recordRef: o.recordRef, email: o.email, name: o.name, department: o.department })
      if (!checked.ok) return { ok: false, error: 'invalid', field: checked.error }
      // An invitation is a way into an account: a recent passkey proof is needed.
      if (!me.fresh) return { ok: false, error: 'fresh' }
      const listed = await deps.departments.resolve(checked.value.department)
      if (!listed) return { ok: false, error: 'invalid', field: 'department' }
      // A head invites only into their own department, whatever the request says.
      if (me.scope.kind === 'head' && !same(listed.name, me.scope.department)) return { ok: false, error: 'invalid', field: 'department' }
      const value = { ...checked.value, department: listed.name }
      if (me.scope.kind === 'head') {
        // The page address must be a real People page in the head's own department; if the public site cannot be asked, nothing is made.
        const found = deps.people ? await deps.people.lookup(value.recordRef) : null
        if (!found || !found.ok) return { ok: false, error: 'record-unchecked' }
        if (!found.person.found) return { ok: false, error: 'record-unknown' }
        // Same department when the site's department slug is the portal's department key (the public name can be longer, for example "Computer and Software Technology (DCST)"), or when the names are the same.
        const sameKey = !!found.person.departmentKey && !!listed.key && found.person.departmentKey.toLowerCase() === listed.key.toLowerCase()
        const sameName = !!found.person.department && same(found.person.department, me.scope.department)
        if (!sameKey && !sameName) return { ok: false, error: 'record-other-department' }
      }
      const blocked = await deps.invitations.blocker(value)
      if (blocked) return { ok: false, error: blocked }
      const at = now()
      const made = await deps.invitations.create(value, at, me.id)
      const link = `${deps.origin.replace(/\/+$/, '')}/portal/claim/${made.token}`
      const message = invitationMessage({ ...value, link, expiresAt: made.expiresAt, by: me.scope.kind })
      const noHead = !listed.hasHead
      const sent = await deps.mailer.send(message).catch(() => ({ ok: false as const, reason: 'failed' as const }))
      if (sent.ok) {
        await deps.invitations.setDelivery(made.id, 'sent')
        return { ok: true, to: value.email, expiresAt: made.expiresAt, sent: true, noHead }
      }
      await deps.invitations.setDelivery(made.id, 'shown')
      return { ok: true, to: value.email, expiresAt: made.expiresAt, sent: false, subject: message.subject, text: message.text, link, noHead }
    },

    async cancel(id: unknown): Promise<CancelResult> {
      const me = await gate()
      if ('ok' in me) return me
      if (typeof id !== 'string') return { ok: false, error: 'gone' }
      if (!me.fresh) return { ok: false, error: 'fresh' }
      if (me.scope.kind === 'head') {
        // A head cancels only an invitation into their own department.
        const own = me.scope.department
        const mine = (await deps.invitations.recent(50, now())).some((i) => i.id === id && same(i.department, own))
        if (!mine) return { ok: false, error: 'gone' }
      }
      return (await deps.invitations.cancel(id, now())) ? { ok: true } : { ok: false, error: 'gone' }
    },
  }
}
