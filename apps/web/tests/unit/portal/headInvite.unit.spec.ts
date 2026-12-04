/** FP-34 / ADR-0035: a head of department invites into their own department only; the Registrar keeps every department. */
import { describe, expect, it } from 'vitest'

import type { InvitationRow, InvitationStore } from '../../../src/modules/identity/invitations'
import { createInviteService } from '../../../src/modules/portal/registrar/invite'

const DEPTS = [
  { name: 'DCST', sample: false, hasHead: true },
  { name: 'Physics', sample: false, hasHead: false },
]

function setup(who: { id: string; fresh?: boolean; passkey?: boolean } | null, role: 'registrar' | 'head' | 'none', headOf: string | null = 'DCST') {
  const rows: InvitationRow[] = []
  const sent: string[] = []
  const texts: string[] = []
  let n = 0
  const invitations: InvitationStore = {
    async create(input: { recordRef: string; email: string; name: string; department: string }) {
      n += 1
      rows.unshift({ id: `00000000-0000-0000-0000-00000000000${n}`, recordRef: input.recordRef, email: input.email, name: input.name, department: input.department, createdAt: 1, expiresAt: 9e12, state: 'open', delivery: null })
      return { token: `tok${n}`, expiresAt: 9e12, id: rows[0].id }
    },
    async blocker() { return null },
    async setDelivery() {},
    async recent() { return [...rows] },
    async cancel(id: string) { const r = rows.find((x) => x.id === id); if (!r || r.state !== 'open') return false; r.state = 'cancelled'; return true },
  } as unknown as InvitationStore
  const service = createInviteService({
    isVerifier: async () => role === 'registrar',
    headDepartment: async () => (role === 'head' ? headOf : null),
    getVerifier: async () => (who ? { id: who.id, fresh: who.fresh ?? true, hasPasskey: who.passkey ?? true } : null),
    invitations,
    departments: {
      async resolve(name: string) { const d = DEPTS.find((x) => x.name.toLowerCase() === name.trim().toLowerCase()); return d ? { name: d.name, hasHead: d.hasHead } : null },
      async options() { return DEPTS },
    },
    mailer: { async send(m: { to: string; text: string }) { sent.push(m.to); texts.push(m.text); return { ok: false as const, reason: 'failed' as const } } } as never,
    origin: 'https://portal.test',
    now: () => 1,
  })
  return { service, rows, sent, texts }
}

const form = (department: string, n = 1) => ({ recordRef: `sample-person-${n}`, email: `p${n}@example.invalid`, name: `Person ${n}`, department })

describe('head invite scope', () => {
  it('a head invites into their own department', async () => {
    const { service, rows } = setup({ id: 'h1' }, 'head')
    const r = await service.invite(form('DCST'))
    expect(r.ok).toBe(true)
    expect(rows[0].department).toBe('DCST')
    if (r.ok && !r.sent) expect(r.noHead).toBe(false)
  })

  it('the message a head sends says the head invited, not the Registrar’s office; the Registrar’s still says so', async () => {
    const head = setup({ id: 'h1' }, 'head')
    await head.service.invite(form('DCST'))
    expect(head.texts[0]).toContain('Your head of department has invited you')
    expect(head.texts[0]).not.toContain("Registrar's office has invited")
    const reg = setup({ id: 'r1' }, 'registrar')
    await reg.service.invite(form('DCST'))
    expect(reg.texts[0]).toContain("The Registrar's office has invited you")
  })

  it('accepts the department in any letter case and stores the listed spelling', async () => {
    const { service, rows } = setup({ id: 'h1' }, 'head')
    expect((await service.invite(form('dcst'))).ok).toBe(true)
    expect(rows[0].department).toBe('DCST')
  })

  it('refuses another department, and creates nothing', async () => {
    const { service, rows } = setup({ id: 'h1' }, 'head')
    const r = await service.invite(form('Physics'))
    expect(r).toEqual({ ok: false, error: 'invalid', field: 'department' })
    expect(rows).toHaveLength(0)
  })

  it('refuses a department that is not listed', async () => {
    const { service, rows } = setup({ id: 'h1' }, 'head')
    expect(await service.invite(form('Astrology'))).toEqual({ ok: false, error: 'invalid', field: 'department' })
    expect(rows).toHaveLength(0)
  })

  it('shows a head only their own department in the form', async () => {
    const { service } = setup({ id: 'h1' }, 'head')
    const r = await service.departments()
    expect(r.ok && r.options.map((o) => o.name)).toEqual(['DCST'])
  })

  it('shows a head only their own department’s invitations', async () => {
    const reg = setup({ id: 'r1' }, 'registrar')
    await reg.service.invite(form('DCST', 1))
    await reg.service.invite(form('Physics', 2))
    expect((await reg.service.list()).ok && ((await reg.service.list()) as { items: unknown[] }).items).toHaveLength(2)

    const head = setup({ id: 'h1' }, 'head')
    await head.service.invite(form('DCST', 1))
    head.rows.unshift({ id: '00000000-0000-0000-0000-0000000000ff', recordRef: 'sample-person-9', email: 'x@example.invalid', name: 'Other', department: 'Physics', createdAt: 1, expiresAt: 9e12, state: 'open', delivery: null })
    const l = await head.service.list()
    expect(l.ok && l.items.map((i) => i.department)).toEqual(['DCST'])
  })

  it('lets a head cancel their own department’s invitation but not another’s', async () => {
    const { service, rows } = setup({ id: 'h1' }, 'head')
    await service.invite(form('DCST', 1))
    rows.push({ id: '00000000-0000-0000-0000-0000000000ff', recordRef: 'sample-person-9', email: 'x@example.invalid', name: 'Other', department: 'Physics', createdAt: 1, expiresAt: 9e12, state: 'open', delivery: null })
    expect(await service.cancel('00000000-0000-0000-0000-0000000000ff')).toEqual({ ok: false, error: 'gone' })
    expect(rows.find((r) => r.department === 'Physics')?.state).toBe('open')
    expect((await service.cancel(rows[0].id)).ok).toBe(true)
  })

  it('needs a fresh passkey proof, a passkey, and a session', async () => {
    expect(await setup({ id: 'h1', fresh: false }, 'head').service.invite(form('DCST'))).toEqual({ ok: false, error: 'fresh' })
    expect(await setup({ id: 'h1', passkey: false }, 'head').service.invite(form('DCST'))).toEqual({ ok: false, error: 'unavailable' })
    expect(await setup(null, 'head').service.invite(form('DCST'))).toEqual({ ok: false, error: 'session' })
  })

  it('refuses an account that is neither head nor Registrar, the same as before', async () => {
    const { service, rows } = setup({ id: 'p1' }, 'none')
    expect(await service.invite(form('DCST'))).toEqual({ ok: false, error: 'unavailable' })
    expect(await service.list()).toEqual({ ok: false, error: 'unavailable' })
    expect(await service.departments()).toEqual({ ok: false, error: 'unavailable' })
    expect(rows).toHaveLength(0)
  })

  it('keeps the Registrar able to invite into any department', async () => {
    const { service, rows } = setup({ id: 'r1' }, 'registrar')
    expect((await service.invite(form('Physics', 1))).ok).toBe(true)
    expect((await service.invite(form('DCST', 2))).ok).toBe(true)
    expect(rows.map((r) => r.department).sort()).toEqual(['DCST', 'Physics'])
    const d = await service.departments()
    expect(d.ok && d.options).toHaveLength(2)
  })

  it('treats an account that is both Registrar and head as the Registrar', async () => {
    const reg = setup({ id: 'b1' }, 'registrar', 'DCST')
    expect((await reg.service.invite(form('Physics'))).ok).toBe(true)
  })
})
