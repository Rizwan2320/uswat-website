/**
 * CMS-02 over EVERY collection and global in the config, not a sample.
 * Calls the real access functions with a request from each role (and from nobody) and compares
 * with the table in docs/briefs/p3b-collections-and-staff-access.md. A collection that is not in
 * the table fails the test: new collections must be given a rule on purpose.
 */
import type { Access, CollectionConfig, GlobalConfig, PayloadRequest } from 'payload'
import { describe, expect, it } from 'vitest'

import config from '../../src/payload.config'
import { ROLES, type Role } from '../../src/governance/roles'

type Who = Role | 'anonymous'
const ALL: Who[] = [...ROLES, 'anonymous']
const STAFF: Who[] = ROLES.filter((r) => r !== 'auditor')
const ADMINS: Who[] = ['platformAdmin', 'siteManager']
const REVIEWERS: Who[] = ['platformAdmin', 'siteManager', 'approver']

interface Rule {
  read?: Who[]
  create?: Who[]
  update?: Who[]
  delete?: Who[]
}
const NOBODY: Who[] = []

// Delete is STAFF at the access layer because the policy hook decides (slice 3q): a draft that was
// never published may be deleted by whoever may edit it; anything else only by an admin. The
// per-stage rules are proven in governance.access.int.spec.ts.
const governed: Rule = { create: STAFF, update: STAFF, delete: STAFF }
// Departments: only the platform admin creates them (owner decision, 2026-11-21). Programmes: the platform
// admin, or a head of department for a department of their own office (owner decision, 2026-11-24; the
// hooks hold the limit, tests/int/governance.structure.int.spec.ts). Everyone who may edit still edits.
const structure: Rule = { create: ['platformAdmin'], update: STAFF, delete: STAFF }
const programmeRule: Rule = { create: ['platformAdmin', 'approver'], update: STAFF, delete: STAFF }
const adminsWrite: Rule = { create: ADMINS, update: ADMINS, delete: ADMINS }

const COLLECTIONS: Record<string, Rule> = {
  pages: governed,
  posts: governed,
  'affiliated-colleges': governed,
  'merit-lists': governed,
  'contact-directory': governed,
  'article-tags': governed,
  notices: governed,
  events: governed,
  jobs: governed,
  tenders: governed,
  faculties: governed,
  departments: structure,
  programmes: programmeRule,
  offices: governed,
  campuses: governed,
  people: governed,
  // Faculty articles (ADR-0039): written only by the signed receiver; everyone may read (the public sees published, not hidden rows only, tests/int/portalArticles.int.spec.ts). The admins may update, but only the hide switch and its reason (field-level locks, same spec).
  articles: { read: ALL, create: NOBODY, update: ADMINS, delete: NOBODY },
  // A head (approver) may create and delete within their own team: the hooks hold the limits (slice 3hod,
  // tests/int/governance.team.int.spec.ts).
  users: {
    create: ['platformAdmin', 'approver'],
    delete: ['platformAdmin', 'approver'],
    update: [...ROLES],
  },
  'audit-logs': {
    read: ['platformAdmin', 'siteManager', 'auditor'],
    create: NOBODY,
    update: NOBODY,
    delete: NOBODY,
  },
  categories: { read: ALL, ...adminsWrite },
  media: { read: ALL, create: STAFF, update: REVIEWERS, delete: ADMINS },
  redirects: adminsWrite,
  forms: adminsWrite,
  'form-submissions': {
    read: ['platformAdmin', 'siteManager', 'auditor'],
    create: ALL,
    update: NOBODY,
    delete: ['platformAdmin'],
  },
  // Special days: everyone reads the published ones; editors save drafts, publishing is gated in the hook
  // (governance.specialdays.int.spec.ts); only admins delete.
  'special-days': { read: ALL, create: [...REVIEWERS, 'editor'], update: [...REVIEWERS, 'editor'], delete: ADMINS },
  'payload-folders': { create: STAFF, update: REVIEWERS, delete: ADMINS }, // media folders
  search: { create: NOBODY, update: NOBODY, delete: NOBODY },
}
const GLOBALS: Record<string, Rule> = {
  header: { read: ALL, update: ADMINS },
  footer: { read: ALL, update: ADMINS },
  // Everyone reads the published version (drafts only for staff and auditors, tested in
  // governance.homecontent.int.spec.ts); editors save drafts, the publish step is gated in a hook.
  'home-content': { read: ALL, update: ['platformAdmin', 'siteManager', 'approver', 'editor'] },
  // Same roles as the home page; publishing is gated in the global's hook (governance.emergencybanner.int.spec.ts).
  'emergency-banner': { read: ALL, update: ['platformAdmin', 'siteManager', 'approver', 'editor'] },
  'campus-status': { read: ALL, update: ['platformAdmin', 'siteManager', 'approver', 'editor'] },
  'admissions-contact': { read: ALL, update: ['platformAdmin', 'siteManager', 'approver', 'editor'] },
  'admission-calculators': { read: ALL, update: ['platformAdmin', 'siteManager', 'approver', 'editor'] },
  // Written by Payload on every job run; operators only.
  'payload-jobs-stats': { read: ADMINS, update: NOBODY },
}
/** Payload's own bookkeeping; per-user or system, not editorial content. */
const INTERNAL = new Set([
  'payload-locked-documents',
  'payload-preferences',
  'payload-migrations',
  'payload-jobs',
  'payload-kv',
])

const reqFor = (who: Who, cfg: unknown): PayloadRequest =>
  ({
    payloadAPI: 'REST',
    payload: { config: cfg },
    user:
      who === 'anonymous'
        ? null
        : { id: 1, collection: 'users', role: who, offices: ['registrar'] },
  }) as unknown as PayloadRequest

async function allowed(access: Access | undefined, who: Who, cfg: unknown): Promise<boolean> {
  if (!access) return who !== 'anonymous' // Payload's default: signed in
  const result = await access({ req: reqFor(who, cfg), id: 1, data: {} } as never)
  return result !== false
}

const cfgPromise = Promise.resolve(config)

describe('CMS-02 role matrix over every collection and global', () => {
  it('every collection and global has an expected rule', async () => {
    const cfg = await cfgPromise
    const unknown = [
      ...cfg.collections.map((c) => c.slug).filter((s) => !(s in COLLECTIONS) && !INTERNAL.has(s)),
      ...(cfg.globals ?? []).map((g) => g.slug).filter((s) => !(s in GLOBALS)),
    ]
    expect(unknown, 'add a rule to the table in this test and in the brief').toEqual([])
  })

  it('collections', async () => {
    const cfg = await cfgPromise
    const wrong: string[] = []
    for (const c of cfg.collections as CollectionConfig[]) {
      const rule = COLLECTIONS[c.slug]
      if (!rule) continue
      for (const action of ['read', 'create', 'update', 'delete'] as const) {
        const expected = rule[action]
        if (!expected) continue
        for (const who of ALL) {
          const got = await allowed(c.access?.[action] as Access | undefined, who, cfg)
          if (got !== expected.includes(who))
            wrong.push(`${c.slug}.${action} as ${who}: got ${got}, expected ${!got}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })

  it('globals', async () => {
    const cfg = await cfgPromise
    const wrong: string[] = []
    for (const g of (cfg.globals ?? []) as GlobalConfig[]) {
      const rule = GLOBALS[g.slug]
      if (!rule) continue
      for (const action of ['read', 'update'] as const) {
        const expected = rule[action]
        if (!expected) continue
        for (const who of ALL) {
          const got = await allowed(g.access?.[action] as Access | undefined, who, cfg)
          if (got !== expected.includes(who))
            wrong.push(`${g.slug}.${action} as ${who}: got ${got}, expected ${!got}`)
        }
      }
    }
    expect(wrong).toEqual([])
  })
})
