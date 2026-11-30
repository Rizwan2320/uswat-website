/**
 * The Registrar invites a person (FP-01, section 5.6). Free of Next and PostgreSQL. The Verifier comes from the session only.
 * The link is a secret: it is returned once in the result and never stored (only its hash is). When a mailer really sends the message,
 * the link is not returned at all.
 */
import { checkInvite, type InvitationRow, type InvitationStore } from '../../identity/invitations'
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
  | { ok: false; error: 'fresh' | 'has-account' | 'claimed' }
  | { ok: false; error: 'invalid'; field: InviteFieldError }
export type InvitesResult = { ok: true; items: InvitationRow[] } | Gate
export type CancelResult = { ok: true } | Gate | { ok: false; error: 'fresh' | 'gone' }

export function createInviteService(deps: {
  isVerifier: (userId: string) => Promise<boolean>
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
  async function gate(): Promise<VerifierSession | Gate> {
    const me = await deps.getVerifier()
    if (!me) return { ok: false, error: 'session' }
    if (!me.hasPasskey || !(await deps.isVerifier(me.id))) return { ok: false, error: 'unavailable' }
    return me
  }
  return {
    async list(): Promise<InvitesResult> {
      const me = await gate()
      if ('ok' in me) return me
      return { ok: true, items: await deps.invitations.recent(20, now()) }
    },

    /** The listed departments for the invite form, each with whether it has an active head. */
    async departments(): Promise<{ ok: true; options: { name: string; sample: boolean; hasHead: boolean }[] } | Gate> {
      const me = await gate()
      if ('ok' in me) return me
      return { ok: true, options: await deps.departments.options() }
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
      const value = { ...checked.value, department: listed.name }
      const blocked = await deps.invitations.blocker(value)
      if (blocked) return { ok: false, error: blocked }
      const at = now()
      const made = await deps.invitations.create(value, at, me.id)
      const link = `${deps.origin.replace(/\/+$/, '')}/portal/claim/${made.token}`
      const message = invitationMessage({ ...value, link, expiresAt: made.expiresAt })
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
      return (await deps.invitations.cancel(id, now())) ? { ok: true } : { ok: false, error: 'gone' }
    },
  }
}
