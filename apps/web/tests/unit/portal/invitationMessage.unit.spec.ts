import { describe, expect, it } from 'vitest'

import { invitationMessage } from '@/modules/portal/mail/invitation'
import { demoMailer } from '@/modules/portal/mail/demoMailer'

describe('the invitation message (FP-23)', () => {
  const m = invitationMessage({ name: 'Dr. Sample', email: 'sample@example.invalid', department: 'Department of Chemistry', link: 'https://portal.test/portal/claim/TOKEN', expiresAt: Date.UTC(2026, 11, 1, 9, 30) })
  it('is addressed to the person and carries the link once', () => {
    expect(m.to).toBe('sample@example.invalid')
    expect(m.subject).toBe('Your invitation to the University of Swat faculty portal')
    expect(m.text.split('https://portal.test/portal/claim/TOKEN')).toHaveLength(2)
    expect(m.text).toContain('Dear Dr. Sample,')
    expect(m.text).toContain('Department of Chemistry')
  })
  it('says when it expires, that it works once, and that it is a sample', () => {
    expect(m.text).toContain('1 December 2026')
    expect(m.text).toContain('works once')
    expect(m.text).toContain('sample portal')
  })
  it('says who invited: the Registrar’s office by default, the head of department when a head did (FP-34)', () => {
    const base = { name: 'Dr. Sample', email: 'sample@example.invalid', department: 'Physics', link: 'https://portal.test/portal/claim/TOKEN', expiresAt: Date.UTC(2026, 11, 1) }
    expect(invitationMessage(base).text).toContain("The Registrar's office has invited you")
    const head = invitationMessage({ ...base, by: 'head' }).text
    expect(head).toContain('Your head of department has invited you')
    expect(head).not.toContain("Registrar's office has invited")
  })
  it('the demonstration mailer sends nothing and says so', async () => {
    expect(await demoMailer.send(m)).toEqual({ ok: false, reason: 'not-configured' })
  })
})
