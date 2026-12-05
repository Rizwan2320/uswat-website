// @vitest-environment node
/* eslint-disable @typescript-eslint/no-explicit-any -- stored shapes are read loosely and checked by the assertions */
/**
 * Slice 3bk: an office, directorate or service page carries its sections in the CMS. Real Postgres, access enforced the way the
 * admin does it. What is stored is what the page shows: the stored record, merged over its profile, gives the profile back.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}))

import { officePageContent } from '../../src/collections/officeProfileToCms'
import type { User } from '../../src/payload-types'
import { mergeOfficeProfile } from '../../src/site/offices/cmsContent'
import { OFFICE_PROFILES, PAGE_PROFILES, profileForOffice, profileForPage } from '../../src/site/offices/profiles'
import { as, getTestPayload, makeUser, uniq } from '../helpers/governance'

let payload: Payload
let admin: User, editor: User, approver: User
const gov = { ownerOffice: 'Registrar', source: 'https://example.test/source' }

const make = (data: Record<string, any>) =>
  payload.create({
    collection: 'offices',
    draft: true,
    data: { name: uniq('office'), governance: gov, ...data } as never,
    ...as(admin),
  }) as Promise<{ id: number }>

const read = (id: number, draft = true) =>
  payload.findByID({ collection: 'offices', id, draft, depth: 0, locale: 'en', overrideAccess: true }) as unknown as Promise<Record<string, any>>

async function approve(id: number) {
  for (const [user, governance] of [
    [editor, { status: 'in_review' }],
    [approver, { status: 'approved', verificationStatus: 'verified' }],
  ] as const) {
    await payload.update({ collection: 'offices', id, draft: true, data: { governance } as never, ...as(user) })
  }
}
const publish = (id: number) =>
  payload.update({ collection: 'offices', id, data: { _status: 'published', governance: {} } as never, ...as(approver) })
async function publishError(id: number): Promise<string | null> {
  try {
    await publish(id)
    return null
  } catch (e) {
    const err = e as Error & { data?: { errors?: { message?: string }[] } }
    return [err.message, ...(err.data?.errors ?? []).map((x) => x.message ?? '')].join(' | ')
  }
}

beforeAll(async () => {
  payload = await getTestPayload()
  admin = await makeUser(payload, 'platformAdmin')
  editor = await makeUser(payload, 'editor', ['Registrar'])
  approver = await makeUser(payload, 'approver', ['Registrar'])
}, 60_000)

// An office with services, the downloads page (the longest lists) and a campus page (links, people, figures).
const SAMPLES = [
  OFFICE_PROFILES.find((p) => p.services?.length)!,
  profileForPage('downloads')!,
  PAGE_PROFILES.find((p) => p.slug.includes('campus'))!,
]

describe('every section of an office page is stored and read back', () => {
  it.each(SAMPLES.map((p) => [p.slug, p] as const))('%s: stored record, merged over its profile, gives the profile back', async (_slug, profile) => {
    const o = await make(officePageContent(profile))
    const doc = await read(o.id)
    const merged = mergeOfficeProfile(profile, doc as never)
    expect(merged.lead).toBe(profile.lead)
    expect(merged.about ?? []).toEqual(profile.about ?? [])
    expect(merged.stats ?? []).toEqual((profile.stats ?? []).map((s) => ({ value: String(s.value), label: s.label })))
    expect(merged.services ?? []).toEqual(profile.services ?? [])
    expect((merged.statements ?? []).map((s) => s.paragraphs)).toEqual((profile.statements ?? []).map((s) => s.paragraphs))
    expect((merged.itemLists ?? []).map((l) => l.items)).toEqual((profile.itemLists ?? []).map((l) => l.items))
    expect(merged.milestones ?? []).toEqual(profile.milestones ?? [])
    expect(merged.links ?? []).toEqual(profile.links ?? [])
    expect((merged.people ?? []).map((x) => x.name)).toEqual(profile.people.map((x) => x.name))
    expect(merged.address).toBe(profile.address)
  }, 60_000)

  it('keeps the new fields in saved versions', async () => {
    const o = await make({ pageContent: { lead: 'A line for the version.' } })
    const v = (await payload.findVersions({ collection: 'offices', where: { parent: { equals: o.id } }, depth: 0, overrideAccess: true })) as unknown as {
      docs: { version: { pageContent?: { lead?: string } } }[]
    }
    expect(v.docs[0].version.pageContent?.lead).toBe('A line for the version.')
  })

  it('translates the words in a row without rebuilding the row (Urdu), and falls back to English', async () => {
    const o = await make({ pageContent: { stats: [{ value: '12', label: 'Rooms' }] } })
    const en = (await read(o.id)).pageContent.stats[0]
    await payload.update({
      collection: 'offices',
      id: o.id,
      draft: true,
      locale: 'ur',
      data: { pageContent: { stats: [{ id: en.id, value: '12', label: 'کمرے' }] } } as never,
      ...as(admin),
    })
    const ur = (await payload.findByID({ collection: 'offices', id: o.id, draft: true, depth: 0, locale: 'ur', overrideAccess: true })) as any
    expect(ur.pageContent.stats).toHaveLength(1)
    expect(ur.pageContent.stats[0].label).toBe('کمرے')
    expect((await read(o.id)).pageContent.stats[0].label).toBe('Rooms')
  })
})

describe('plain text and safe links, checked when the office is published', () => {
  it.each([
    ['a web address in a sentence', { about: [{ text: 'Read it at https://example.invalid/page today.' }] }, /link|address/i],
    ['HTML in a service', { services: [{ icon: 'book', title: 'Loans', text: 'Borrow <b>books</b>.' }] }, /html|tag/i],
    ['an unsafe link', { links: [{ label: 'Portal', href: 'javascript:alert(1)' }] }, /web address|path/i],
    ['a date that is not a date', { milestones: [{ date: 'last year', title: 'Opened' }] }, /year-month-day/i],
  ])('%s: a draft may hold it, publishing refuses it', async (_name, pageContent, message) => {
    const o = await make({ pageContent })
    await approve(o.id)
    expect(await publishError(o.id)).toMatch(message)
  })

  it('plain words publish, and the published record is what the public read returns', async () => {
    const profile = SAMPLES[0]
    const o = await make({ hours: 'Monday to Friday, 9 to 4', pageContent: { lead: 'A plain opening line.', about: [{ text: 'A plain paragraph.' }] } })
    await approve(o.id)
    expect(await publishError(o.id)).toBeNull()
    // The public read: no user, access enforced, published only.
    const publicDoc = (await payload.findByID({ collection: 'offices', id: o.id, draft: false, depth: 0, locale: 'en', overrideAccess: false })) as any
    const merged = mergeOfficeProfile(profile, publicDoc)
    expect(merged.lead).toBe('A plain opening line.')
    expect(merged.about).toEqual(['A plain paragraph.'])
    expect(merged.hours).toBe('Monday to Friday, 9 to 4')
    // Sections the record leaves empty keep the profile's.
    expect(merged.services).toEqual(profile.services)
  }, 60_000)
})

describe('the service pages have records to edit', () => {
  it('every service page profile has a slug an office record can carry', () => {
    for (const p of PAGE_PROFILES) {
      expect(p.slug, p.slug).toMatch(/^[a-z0-9-]+$/)
      expect(profileForOffice(p.slug) ?? profileForPage(p.slug), p.slug).toBeTruthy()
    }
  })
})
