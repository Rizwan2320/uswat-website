import { describe, expect, it } from 'vitest'

import { roleChoices } from '../../src/governance/roleChoices'
import { ROLES, ROLE_LABELS } from '../../src/governance/roles'

const all = ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }))
const values = (xs: { value: string }[]) => xs.map((x) => x.value)

describe('role choices (slice 3bc)', () => {
  it('offers a platform admin every role except Site Manager', () => {
    expect(values(roleChoices(all, { role: 'platformAdmin' }, 'contributor'))).toEqual([
      'platformAdmin',
      'approver',
      'editor',
      'contributor',
      'auditor',
    ])
  })

  it('still shows Site Manager on an account that already has it', () => {
    expect(values(roleChoices(all, { role: 'platformAdmin' }, 'siteManager'))).toContain('siteManager')
  })

  it('offers a head only Programme coordinator and Contributor, plus what the account has', () => {
    expect(values(roleChoices(all, { role: 'approver' }, 'contributor'))).toEqual(['editor', 'contributor'])
    expect(values(roleChoices(all, { role: 'approver' }, 'editor'))).toEqual(['editor', 'contributor'])
    // an account the head cannot manage keeps showing its own role, nothing more
    expect(values(roleChoices(all, { role: 'approver' }, 'auditor'))).toEqual(['editor', 'contributor', 'auditor'])
  })

  it('offers everyone else only the role the account already has', () => {
    for (const role of ['siteManager', 'editor', 'contributor', 'auditor', undefined, 7]) {
      expect(values(roleChoices(all, { role }, 'editor'))).toEqual(['editor'])
    }
    expect(values(roleChoices(all, null, 'contributor'))).toEqual(['contributor'])
    expect(values(roleChoices(all, undefined, undefined))).toEqual([])
  })

  it('never changes the list it is given', () => {
    const before = JSON.stringify(all)
    roleChoices(all, { role: 'approver' }, 'editor')
    expect(JSON.stringify(all)).toBe(before)
  })

  it('names the roles the way the owner asked', () => {
    expect(ROLE_LABELS.approver).toBe('Head of department or office')
    expect(ROLE_LABELS.editor).toBe('Programme coordinator')
  })
})
