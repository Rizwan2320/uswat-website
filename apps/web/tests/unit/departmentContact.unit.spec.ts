import { describe, expect, it } from 'vitest'

import { contactOf } from '../../src/site/academics/cmsContent'

const doc = (fields: Record<string, unknown>) => ({ id: 1, ...fields })
const profile = {
  phones: [{ number: '0946-000000', label: 'Office' }],
  emails: ['office@example.edu.pk'],
}

describe('contactOf: phones and e-mails come from the CMS record first', () => {
  it('shows what the department entered in the CMS', () => {
    const c = contactOf(
      doc({ emails: [{ email: 'dcst@example.edu.pk' }, { email: 'chair.dcst@example.edu.pk' }] }),
      null,
    )
    expect(c.emails).toEqual(['dcst@example.edu.pk', 'chair.dcst@example.edu.pk'])
    expect(c.phones).toEqual([])
  })

  it('shows CMS phones, with an optional label, once the collection has a phones field', () => {
    const c = contactOf(
      doc({ phones: [{ number: '0946-111111', label: 'Chair' }, { number: '0946-222222' }] }),
      null,
    )
    expect(c.phones).toEqual([{ number: '0946-111111', label: 'Chair' }, { number: '0946-222222' }])
  })

  it('falls back to the profile, field by field, when the CMS list is empty or missing', () => {
    expect(contactOf(doc({}), profile)).toEqual({ phones: profile.phones, emails: profile.emails })
    expect(contactOf(doc({ emails: [] }), profile).emails).toEqual(profile.emails)
    const mixed = contactOf(doc({ emails: [{ email: 'new@example.edu.pk' }] }), profile)
    expect(mixed.emails).toEqual(['new@example.edu.pk'])
    expect(mixed.phones).toEqual(profile.phones)
  })

  it('shows nothing when neither the CMS nor the profile has anything (the page then says so)', () => {
    expect(contactOf(doc({}), undefined)).toEqual({ phones: [], emails: [] })
    expect(contactOf(doc({ emails: 'x', phones: 5 }), null)).toEqual({ phones: [], emails: [] })
  })

  it('does not publish a placeholder address on a reserved .invalid domain, as the seed gives DCST', () => {
    expect(contactOf(doc({ emails: [{ email: 'dcst@sample.invalid' }] }), null).emails).toEqual([])
    expect(contactOf(doc({ emails: [{ email: 'dcst@sample.invalid' }] }), profile).emails).toEqual(
      profile.emails,
    )
  })

  it('does not show a malformed address or an empty number', () => {
    const c = contactOf(
      doc({
        emails: [
          { email: 'not an address' },
          { email: '<b>x</b>@y.z' },
          { email: 'ok@example.edu.pk' },
        ],
        phones: [{ number: '  ' }],
      }),
      null,
    )
    expect(c.emails).toEqual(['ok@example.edu.pk'])
    expect(c.phones).toEqual([])
  })
})
