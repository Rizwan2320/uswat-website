import { describe, expect, it } from 'vitest'

import {
  contactNumberValidate,
  contactPublishProblems,
  DEFAULT_GREETING,
  normalizeWhatsAppNumber,
  whatsappHref,
} from '../../src/governance/admissionsContact'
import { toAdmissionsContact } from '../../src/site/home/admissionsContactMap'

const now = new Date('2026-12-03T10:00:00.000Z')
const good = { whatsappNumber: '+92 300 1234567', source: 'Confirmed by the Admissions office, letter of 3 December 2026.', verifiedAt: '2026-12-03' }

describe('normalizeWhatsAppNumber', () => {
  it('turns the usual ways of writing a number into digits with a country code', () => {
    for (const raw of ['+92 300 1234567', '+92-300-1234567', '0092 300 1234567', '923001234567', '0300 1234567', '0300-1234567', '(+92) 300.1234567'])
      expect(normalizeWhatsAppNumber(raw), raw).toBe('923001234567')
  })
  it('accepts a number from another country', () => {
    expect(normalizeWhatsAppNumber('+44 7700 900123')).toBe('447700900123')
  })
  it('holds a +92 number to exactly ten digits after the country code', () => {
    expect(normalizeWhatsAppNumber('+92 300 12345')).toBeNull()
    expect(normalizeWhatsAppNumber('+92 300 123456789')).toBeNull()
    expect(normalizeWhatsAppNumber('+92 300 1234567')).toBe('923001234567')
  })
  it('refuses a local landline, which would be read as a mobile and dial a wrong number', () => {
    expect(normalizeWhatsAppNumber('0946-730510')).toBeNull()
    expect(normalizeWhatsAppNumber('0946730510')).toBeNull()
  })
  it('refuses anything that is not a phone number', () => {
    for (const raw of ['', '   ', null, undefined, 'abc', '12345', '+92 300 12345', '+0 300 1234567', '1234567890123456', 'wa.me/923001234567', '+92 300 1234567 ext 5', '<b>1</b>'])
      expect(normalizeWhatsAppNumber(raw as never), String(raw)).toBeNull()
  })
})

describe('whatsappHref', () => {
  it('builds the wa.me link with the message encoded', () => {
    expect(whatsappHref('923001234567', 'Hello & welcome')).toBe('https://wa.me/923001234567?text=Hello%20%26%20welcome')
  })
  it('leaves out an empty message', () => {
    expect(whatsappHref('923001234567', '  ')).toBe('https://wa.me/923001234567')
    expect(whatsappHref('923001234567')).toBe('https://wa.me/923001234567')
  })
})

describe('contactNumberValidate', () => {
  it('allows empty and a good number, and explains a bad one', () => {
    expect(contactNumberValidate('')).toBe(true)
    expect(contactNumberValidate(undefined)).toBe(true)
    expect(contactNumberValidate('0300 1234567')).toBe(true)
    expect(contactNumberValidate('0946-730510')).toMatch(/country code/)
  })
})

describe('contactPublishProblems', () => {
  it('lets an empty number publish with anything: that is how the button is taken down', () => {
    expect(contactPublishProblems({ whatsappNumber: '', source: '', verifiedAt: 'junk' }, now)).toEqual([])
    expect(contactPublishProblems(null, now)).toEqual([])
  })
  it('accepts a number with a source and a date', () => {
    expect(contactPublishProblems(good, now)).toEqual([])
  })
  it('names each thing that is missing or wrong', () => {
    expect(contactPublishProblems({ ...good, whatsappNumber: '0946-730510' }, now).map((p) => p.code)).toEqual(['CONTACT_NUMBER_INVALID'])
    expect(contactPublishProblems({ ...good, source: '  ' }, now).map((p) => p.code)).toEqual(['CONTACT_SOURCE_MISSING'])
    expect(contactPublishProblems({ ...good, verifiedAt: null }, now).map((p) => p.code)).toEqual(['CONTACT_DATE_INVALID'])
    expect(contactPublishProblems({ ...good, verifiedAt: 'next week' }, now).map((p) => p.code)).toEqual(['CONTACT_DATE_INVALID'])
    expect(contactPublishProblems({ ...good, verifiedAt: '2027-03-01' }, now).map((p) => p.code)).toEqual(['CONTACT_DATE_FUTURE'])
  })
  it('allows a confirmation dated today, even late in the day', () => {
    expect(contactPublishProblems({ ...good, verifiedAt: '2026-12-03T23:59:00.000Z' }, now)).toEqual([])
  })
})

describe('toAdmissionsContact (what the site draws)', () => {
  it('draws nothing without a document, without a number or with an unusable one', () => {
    expect(toAdmissionsContact(null)).toBeNull()
    expect(toAdmissionsContact({})).toBeNull()
    expect(toAdmissionsContact({ ...good, whatsappNumber: '' })).toBeNull()
    expect(toAdmissionsContact({ ...good, whatsappNumber: '0946-730510' })).toBeNull()
  })
  it('draws nothing for a number that has no stated source, even if it was saved', () => {
    expect(toAdmissionsContact({ ...good, source: '' })).toBeNull()
    expect(toAdmissionsContact({ ...good, source: null })).toBeNull()
  })
  it('draws the link with the standard greeting when none is typed', () => {
    expect(toAdmissionsContact(good)).toEqual({ href: `https://wa.me/923001234567?text=${encodeURIComponent(DEFAULT_GREETING)}` })
  })
  it('uses the editor\'s greeting and keeps the reply hours', () => {
    const v = toAdmissionsContact({ ...good, greeting: 'Salam, fee question', hours: ' We reply 9 to 4 ' })
    expect(v).toEqual({ href: 'https://wa.me/923001234567?text=Salam%2C%20fee%20question', hours: 'We reply 9 to 4' })
  })
  it('never puts anything but digits in the address', () => {
    const v = toAdmissionsContact({ ...good, whatsappNumber: '+92 300 1234567' })
    expect(v?.href.startsWith('https://wa.me/923001234567')).toBe(true)
  })
})
