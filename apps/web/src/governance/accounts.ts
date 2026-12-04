/**
 * Accounts for heads and coordinators (slice 3av, docs/briefs/p3av-accounts-and-landing.md).
 *
 * Pure functions, no Payload imports, so every case is a table in a unit test:
 * - what a new account should hold for "the head of this department" and "the coordinator of this programme";
 * - what page an account opens, and what is wrong with it (shown on the Users form and the dashboards);
 * - the address of the prefilled "create account" form.
 *
 * Nothing here grants anything. The limits stay in teamAccess.ts and the Users hooks; this only helps a person
 * choose the right values and see the result before they save.
 */

import { dropSamples } from './sampleRecords'
import { normalizeOffice } from './roles'

export type Id = string | number

export interface DepartmentRef {
  id: Id
  name: string
  /** The department's owner office (its English name, set by `departmentOwnsItself`). */
  office: string
  published: boolean
}

export interface ProgrammeRef {
  id: Id
  name: string
  departmentId: Id | null
  /** The department's office, which the programme inherits. */
  office: string
}

/** What an account form holds, as far as these rules care. */
export interface AccountDraft {
  role?: unknown
  offices?: unknown
  programmes?: unknown
}

export type AccountKind = 'head' | 'coordinator' | 'office' | 'other'

export interface OpenedPage {
  collection: 'departments' | 'programmes'
  id: Id
  name: string
}

export interface AccountTarget {
  kind: AccountKind
  /** "Head of Department of Physics" */
  title: string
  /** The pages this account opens from its dashboard. */
  opens: OpenedPage[]
  /** Things to fix before the person signs in, in plain words. Empty when the account is right. */
  problems: string[]
}

const idKey = (v: unknown): string | null => {
  if (typeof v === 'string' || typeof v === 'number') return String(v)
  if (typeof v === 'object' && v !== null && 'id' in v) return idKey((v as { id: unknown }).id)
  return null
}

const officesOf = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.map(normalizeOffice).filter(Boolean))] : []

const idsOf = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.map(idKey).filter((x): x is string => x !== null))] : []

const list = (names: string[]): string => names.join(', ')

/** What a new head of this department's account holds. */
export function headAccount(dept: Pick<DepartmentRef, 'office'>) {
  return {
    role: 'approver' as const,
    offices: [normalizeOffice(dept.office)],
    programmes: [] as Id[],
  }
}

/** What a new coordinator of this programme's account holds. The office is the department's. */
export function coordinatorAccount(prog: Pick<ProgrammeRef, 'id' | 'office'>) {
  return { role: 'editor' as const, offices: [normalizeOffice(prog.office)], programmes: [prog.id] }
}

/** The offices a coordinator must have: those of the departments of their programmes. */
export function officesForProgrammes(programmes: Pick<ProgrammeRef, 'office'>[]): string[] {
  return [...new Set(programmes.map((p) => normalizeOffice(p.office)).filter(Boolean))]
}

/** What an account opens and what is wrong with it. */
export function describeAccount(
  draft: AccountDraft,
  departments: DepartmentRef[],
  programmes: ProgrammeRef[],
): AccountTarget {
  const role = typeof draft.role === 'string' ? draft.role : 'contributor'
  const offices = officesOf(draft.offices)

  if (role === 'approver') {
    const matched = departments.filter((d) => offices.includes(normalizeOffice(d.office)))
    const problems: string[] = []
    if (offices.length === 0)
      problems.push('Choose the department this person leads, under Offices.')
    else if (matched.length === 0)
      problems.push(
        `No department matches ${list(offices)}, so this person gets no department page. That is right for a central office such as the Registrar; for a department, choose it from the list under Offices.`,
      )
    for (const d of matched)
      if (!d.published)
        problems.push(
          `${d.name} is still a draft. Publish it first, otherwise its head cannot open it.`,
        )
    return {
      kind: matched.length > 0 ? 'head' : 'office',
      title:
        matched.length > 0
          ? `Head of ${list(matched.map((d) => d.name))}`
          : offices.length > 0
            ? `Head of ${list(offices)}`
            : 'Head of an office',
      opens: matched.map((d) => ({ collection: 'departments' as const, id: d.id, name: d.name })),
      problems,
    }
  }

  if (role === 'editor' && idsOf(draft.programmes).length > 0) {
    const wanted = idsOf(draft.programmes)
    const found = wanted
      .map((w) => programmes.find((p) => String(p.id) === w))
      .filter((p): p is ProgrammeRef => p !== undefined)
    const problems: string[] = []
    if (found.length < wanted.length)
      problems.push('A programme on this account could not be found. Choose it again.')
    // A coordinator's office follows the programme on save; say so when the form shows something else.
    const should = officesForProgrammes(found)
    if (found.length > 0 && should.some((o) => !offices.includes(o)))
      problems.push(
        `Their office will be set to ${list(should)} when you save, so they appear in their head's team list.`,
      )
    return {
      kind: 'coordinator',
      title: `Coordinator of ${list(found.map((p) => p.name)) || 'a programme'}`,
      opens: found.map((p) => ({ collection: 'programmes' as const, id: p.id, name: p.name })),
      problems,
    }
  }

  const label: Record<string, string> = {
    platformAdmin: 'Platform Admin',
    siteManager: 'Site Manager',
    editor: 'Programme coordinator',
    contributor: 'Contributor',
    auditor: 'Auditor',
  }
  return {
    kind: 'other',
    title: `${label[role] ?? 'Staff member'}${offices.length > 0 ? ` of ${list(offices)}` : ''}`,
    opens: [],
    problems: [],
  }
}

/**
 * `?for=head:12` / `?for=coordinator:34` on the new-account screen open the form already set for that page.
 * Without an id (`?for=head`, `?for=coordinator`, `?for=contributor`, slice 3bd) the form sets only the role and
 * shows a dropdown of every page to choose from; those are the three links of the Accounts menu section.
 */
export type ForParam =
  { kind: 'head' | 'coordinator'; id: string | null } | { kind: 'contributor'; id: null }

export function parseFor(value: unknown): ForParam | null {
  if (typeof value !== 'string') return null
  const v = value.trim()
  if (v === 'contributor') return { kind: 'contributor', id: null }
  const m = /^(head|coordinator)(?::([A-Za-z0-9_-]{1,40}))?$/.exec(v)
  return m ? { kind: m[1] as 'head' | 'coordinator', id: m[2] ?? null } : null
}

/** The address of the new-account form, prefilled for a head of a department or a coordinator of a programme. */
export function createAccountHref(
  adminRoute: string,
  kind: 'head' | 'coordinator',
  id: Id,
): string {
  return `${adminRoute}/collections/users/create?for=${kind}:${encodeURIComponent(String(id))}`
}

/** The address of the blank new-account form for one kind, as the Accounts menu links to it. */
export function newAccountHref(
  adminRoute: string,
  kind: 'head' | 'coordinator' | 'contributor',
): string {
  return `${adminRoute}/collections/users/create?for=${kind}`
}

export interface OfficeRef {
  id: Id
  name: string
  /** The office word this page owns (what a head's account must hold to open it). */
  office: string
}

export interface Choice {
  /** What the dropdown stores: the page's id, as text. */
  value: string
  label: string
  /** The group heading, so a long list stays readable. */
  group: string
}

const named = (n: string) => n.trim() !== '' && !/^#\d+$/.test(n.trim())

/**
 * Every page a head of department or office can be made head of: each named department, then each named
 * central office. A draft is listed and says so (its head can open it only after it is published); a page with
 * no name yet is left out, because nobody could tell it from another. Alphabetical inside each group.
 */
export function headChoices(departments: DepartmentRef[], offices: OfficeRef[]): Choice[] {
  const byName = (a: Choice, b: Choice) => a.label.localeCompare(b.label)
  const d = dropSamples(
    departments.filter((x) => named(x.name)),
    (x) => x.name,
  )
    .map((x) => ({
      value: `departments:${x.id}`,
      label: x.published ? x.name : `${x.name} (draft)`,
      group: 'Departments',
    }))
    .sort(byName)
  const o = dropSamples(
    offices.filter((x) => named(x.name)),
    (x) => x.name,
  )
    .map((x) => ({ value: `offices:${x.id}`, label: x.name, group: 'Offices' }))
    .sort(byName)
  return [...d, ...o]
}

/** Every named programme, grouped by its department (a programme with no department goes last). */
export function coordinatorChoices(
  programmes: ProgrammeRef[],
  departments: DepartmentRef[],
): Choice[] {
  const deptName = (id: Id | null) => {
    const d = id === null ? undefined : departments.find((x) => String(x.id) === String(id))
    return d && named(d.name) ? d.name : 'Other programmes'
  }
  const rows = dropSamples(
    programmes.filter((p) => named(p.name)),
    (p) => p.name,
  ).map((p) => ({ value: String(p.id), label: p.name, group: deptName(p.departmentId) }))
  const last = 'Other programmes'
  return rows.sort((a, b) =>
    a.group === b.group
      ? a.label.localeCompare(b.label)
      : a.group === last
        ? 1
        : b.group === last
          ? -1
          : a.group.localeCompare(b.group),
  )
}

/** The head account for a page chosen from `headChoices`: its role and the office word it holds. */
export function headFromChoice(
  value: string,
  departments: DepartmentRef[],
  offices: OfficeRef[],
): ReturnType<typeof headAccount> | null {
  const [kind, id] = value.split(':')
  const found =
    kind === 'departments'
      ? departments.find((d) => String(d.id) === id)
      : kind === 'offices'
        ? offices.find((o) => String(o.id) === id)
        : undefined
  return found && normalizeOffice(found.office) !== '' ? headAccount(found) : null
}

/**
 * Slice 3bf: the programmes a head of department may make a coordinator for. A programme takes its department's
 * owner office, so a department's head gets that department's programmes and no others. `null` means no limit
 * (a platform admin). The server refuses the rest (`TEAM_PROGRAMME_FORBIDDEN`); this only keeps the list honest.
 */
export function programmesOfOffices(
  programmes: ProgrammeRef[],
  scope: readonly string[] | null,
): ProgrammeRef[] {
  if (scope === null) return programmes
  const mine = new Set(scope.map(normalizeOffice))
  return programmes.filter((p) => mine.has(normalizeOffice(p.office)))
}
