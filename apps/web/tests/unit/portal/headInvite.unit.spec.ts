/** FP-34 / ADR-0035: a head of department invites into their own department only; the Registrar keeps every department. */
import { describe, expect, it } from 'vitest'

import type { InvitationRow, InvitationStore } from '../../../src/modules/identity/invitations'
import type { LookupResult } from '../../../src/modules/portal/bridge/personLookup'
import { createInviteService } from '../../../src/modules/portal/registrar/invite'

const DEPTS = [
  { name: 'DCST', key: 'dcst', sample: false, hasHead: true },
  { name: 'Physics', key: 'physics', sample: false, hasHead: false },
]

type Lookup = (slug: string) => Promise<LookupResult>
const inDcst: Lookup = async () => ({ ok: true, person: { found: true, department: 'DCST' } })

function setup(who: { id: string; fresh?: boolean; passkey?: boolean } | null, role: 'registrar' | 'head' | 'none', headOf: string | null = 'DCST', lookup: Lookup | null = inDcst, blocker: 'has-account' | 'claimed' | null = null) {
  const asked: string[] = []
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
    async blocker() { return blocker },
    async setDelivery() {},
    async recent() { return [...rows] },
    async cancel(id: string) { const r = rows.find((x) => x.id === id); if (!r || r.state !== 'open') return false; r.state = 'cancelled'; return true },
  } as unknown as InvitationStore
  const service = createInviteService({
    isVerifier: async () => role === 'registrar',
    headDepartment: async () => (role === 'head' ? headOf : null),
    ...(lookup ? { people: { lookup: async (slug: string) => { asked.push(slug); return lookup(slug) } } } : {}),
    getVerifier: async () => (who ? { id: who.id, fresh: who.fresh ?? true, hasPasskey: who.passkey ?? true } : null),
    invitations,
    departments: {
      async resolve(name: string) { const d = DEPTS.find((x) => x.name.toLowerCase() === name.trim().toLowerCase()); return d ? { name: d.name, key: d.key, hasHead: d.hasHead } : null },
      async options() { return DEPTS },
    },
    mailer: { async send(m: { to: string; text: string }) { sent.push(m.to); texts.push(m.text); return { ok: false as const, reason: 'failed' as const } } } as never,
    origin: 'https://portal.test',
    now: () => 1,
  })
  return { service, rows, sent, texts, asked }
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

  it('a head’s invitation needs a public page that exists (FP-35)', async () => {
    const { service, rows, sent, asked } = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: false, department: null } }))
    expect(await service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-unknown' })
    expect(rows).toHaveLength(0); expect(sent).toHaveLength(0); expect(asked).toEqual(['sample-person-1'])
  })

  it('a head’s invitation needs the public page to be in the head’s own department', async () => {
    const other = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: 'Physics' } }))
    expect(await other.service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-other-department' })
    expect(other.rows).toHaveLength(0)
    const none = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: null } }))
    expect(await none.service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-other-department' })
    expect(none.rows).toHaveLength(0)
  })

  it('compares the page’s department with the head’s regardless of letter case or spaces', async () => {
    const { service, rows } = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: '  dcst ' } }))
    expect((await service.invite(form('DCST'))).ok).toBe(true)
    expect(rows).toHaveLength(1)
  })

  it('accepts a public department name that is longer than the portal’s when the department slug is the same (live case: "Computer and Software Technology (DCST)")', async () => {
    const { service, rows } = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: 'Computer and Software Technology (DCST)', departmentKey: 'dcst' } }))
    expect((await service.invite(form('DCST'))).ok).toBe(true)
    expect(rows).toHaveLength(1)
  })

  it('refuses the long public name when the slug is another department’s, or when an older site sends no slug', async () => {
    const other = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: 'Computer and Software Technology (DCST)', departmentKey: 'physics' } }))
    expect(await other.service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-other-department' })
    const old = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: 'Computer and Software Technology (DCST)' } }))
    expect(await old.service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-other-department' })
    expect(other.rows).toHaveLength(0); expect(old.rows).toHaveLength(0)
  })

  it('compares the slug ignoring letter case, and a page with no department and no slug is refused', async () => {
    const up = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: 'Long name', departmentKey: 'DCST' } }))
    expect((await up.service.invite(form('DCST'))).ok).toBe(true)
    const none = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: null, departmentKey: null } }))
    expect(await none.service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-other-department' })
  })

  it('makes nothing when the public site cannot be asked: no setting, no answer, or an unusable answer', async () => {
    for (const lookup of [null, async () => ({ ok: false as const, reason: 'config' as const }), async () => ({ ok: false as const, reason: 'network' as const }), async () => ({ ok: false as const, reason: 'server' as const }), async () => ({ ok: false as const, reason: 'rejected' as const })]) {
      const { service, rows, sent } = setup({ id: 'h1' }, 'head', 'DCST', lookup)
      expect(await service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-unchecked' })
      expect(rows).toHaveLength(0); expect(sent).toHaveLength(0)
    }
  })

  it('asks about the page before it says anything about accounts, so a head learns nothing about another department’s people', async () => {
    const { service } = setup({ id: 'h1' }, 'head', 'DCST', async () => ({ ok: true, person: { found: true, department: 'Physics' } }), 'claimed')
    expect(await service.invite(form('DCST'))).toEqual({ ok: false, error: 'record-other-department' })
    const mine = setup({ id: 'h1' }, 'head', 'DCST', inDcst, 'has-account')
    expect(await mine.service.invite(form('DCST'))).toEqual({ ok: false, error: 'has-account' })
  })

  it('does not ask the public site for the Registrar, who may invite before a page exists', async () => {
    const { service, rows, asked } = setup({ id: 'r1' }, 'registrar', 'DCST', async () => ({ ok: false, reason: 'network' }))
    expect((await service.invite(form('Physics'))).ok).toBe(true)
    expect(rows).toHaveLength(1); expect(asked).toHaveLength(0)
  })
})
