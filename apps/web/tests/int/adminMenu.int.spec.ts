// @vitest-environment node
/**
 * Menu tidiness found in a browser pass as every role (P3m-d, P3m-e): editors, approvers and
 * contributors saw Users, Redirects, Forms, Search Results, Header and Footer, none of which they can use.
 * Security is not decided here (see access.matrix.int.spec.ts); this only keeps the menu honest.
 */
import type { Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { hiddenFromEditors } from '@/governance/adminMenu'
import { ROLES } from '@/governance/roles'

import { getTestPayload } from '../helpers/governance'

let payload: Payload
const SETTINGS = ['users', 'redirects', 'forms', 'form-submissions', 'search']
const GLOBALS = ['header', 'footer']
const SEES = ['platformAdmin', 'siteManager', 'auditor']

const hiddenFor = (hidden: unknown, role: string | null): boolean =>
  typeof hidden === 'function'
    ? Boolean(hidden({ user: role ? { id: 1, collection: 'users', role, offices: [] } : null }))
    : Boolean(hidden)

describe('admin menu by role', () => {
  beforeAll(async () => {
    payload = await getTestPayload()
  })

  it.each(SETTINGS)('%s is in the menu only for admins, site managers and the auditor', (slug) => {
    const hidden = payload.collections[slug as 'users'].config.admin?.hidden
    for (const role of ROLES)
      expect(hiddenFor(hidden, role), `${slug} for ${role}`).toBe(!SEES.includes(role))
    expect(hiddenFor(hidden, null)).toBe(true)
  })

  it('Users is also in the menu for a head of an office (slice 3hod), and only when they hold an office', () => {
    const hidden = payload.collections.users.config.admin?.hidden
    const as = (role: string, offices: string[]) =>
      typeof hidden === 'function' &&
      Boolean(hidden({ user: { id: 1, collection: 'users', role, offices } }))
    expect(as('approver', ['registrar'])).toBe(false)
    expect(as('approver', [])).toBe(true)
    for (const role of ['editor', 'contributor']) expect(as(role, ['registrar']), role).toBe(true)
  })

  it.each(GLOBALS)('%s is in the menu only for admins, site managers and the auditor', (slug) => {
    const hidden = payload.config.globals.find((g) => g.slug === slug)?.admin?.hidden
    for (const role of ROLES)
      expect(hiddenFor(hidden, role), `${slug} for ${role}`).toBe(!SEES.includes(role))
  })

  it('what an editor needs every day stays visible', () => {
    for (const slug of [
      'pages',
      'posts',
      'media',
      'notices',
      'events',
      'jobs',
      'tenders',
      'people',
    ]) {
      const hidden = payload.collections[slug as 'pages'].config.admin?.hidden
      expect(hiddenFor(hidden, 'editor'), slug).toBe(false)
      expect(hiddenFor(hidden, 'contributor'), slug).toBe(false)
    }
  })

  it('hiding is tidiness only: an editor is still refused by access, not just by the menu', async () => {
    const editor = { id: 1, collection: 'users', role: 'editor', offices: ['registrar'] }
    await expect(
      payload.create({
        collection: 'redirects',
        data: { from: '/x', to: { type: 'custom', url: 'https://example.test' } } as never,
        user: editor as never,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  describe('the sections of the menu and their order (slice 3bn)', () => {
    type Entity = { slug: string; admin?: { group?: unknown } }
    const english = (g: unknown): string =>
      typeof g === 'string' ? g : ((g as { en?: string } | undefined)?.en ?? '')
    // Payload lists a section where its first entry appears, collections before globals; an entry with no group goes
    // to the built-in "Globals" (globals) or "Collections" (collections) section, which come first. None should.
    const sections = (): Map<string, string[]> => {
      const out = new Map<string, string[]>([
        ['Collections', []],
        ['Globals', []],
      ])
      const all: [string, Entity][] = [
        ...payload.config.collections.map((c): [string, Entity] => ['c', c as Entity]),
        ...payload.config.globals.map((g): [string, Entity] => ['g', g as Entity]),
      ]
      for (const [kind, e] of all) {
        if (e.slug.startsWith('payload-')) continue
        if (e.admin?.group === false) continue
        const name = english(e.admin?.group) || (kind === 'c' ? 'Collections' : 'Globals')
        out.set(name, [...(out.get(name) ?? []), e.slug])
      }
      for (const [k, v] of out) if (v.length === 0) out.delete(k)
      return out
    }

    it('lists the sections in the order Whole Site, Content, Announcements, Organisation, Admissions, Administration', () => {
      expect([...sections().keys()]).toEqual([
        'Whole Site',
        'Content',
        'Announcements',
        'Organisation',
        'Admissions',
        'Administration',
      ])
    })

    it('puts the emergency banner and special days with the other site-wide settings, not under Content', () => {
      const s = sections()
      expect(s.get('Whole Site')).toEqual(
        expect.arrayContaining(['special-days', 'emergency-banner', 'campus-status', 'header', 'footer']),
      )
      // What Whole Site holds shows on every page of the site; the home page's own settings are not in it.
      expect(s.get('Whole Site')).not.toContain('home-content')
      expect(s.get('Content')).toEqual(['pages', 'posts', 'media', 'categories', 'article-tags', 'articles'])
    })

    it('leaves no one-entry sections and no plugin collection in an unnamed one', () => {
      const s = sections()
      expect(s.has('Collections')).toBe(false)
      expect(s.has('Academics')).toBe(false)
      expect(s.has('Directory')).toBe(false)
      expect(s.get('Administration')).toEqual(
        expect.arrayContaining(['users', 'audit-logs', 'redirects', 'forms', 'form-submissions', 'search']),
      )
      expect(s.get('Organisation')).toEqual(expect.arrayContaining(['affiliated-colleges', 'contact-directory']))
      expect(s.get('Admissions')).toEqual(
        expect.arrayContaining(['merit-lists', 'admissions-contact', 'admission-calculators']),
      )
    })

    it('gives the home page its own section, drawn by HomeNav, and keeps it out of every other one (slice 3bn)', () => {
      const home = payload.config.globals.find((g) => g.slug === 'home-content')
      expect(home?.admin?.group).toBe(false)
      for (const members of sections().values()) expect(members).not.toContain('home-content')
      expect(payload.config.admin.components?.beforeNavLinks).toContain('@/admin/HomeNav')
    })

    it('draws Accounts after the sections, not before them', () => {
      const c = payload.config.admin.components
      expect(c?.beforeNavLinks).not.toContain('@/admin/AccountsNav')
      expect(c?.afterNavLinks).toEqual(['@/admin/AccountsNav', '@/admin/NavFoot'])
    })
  })
})
