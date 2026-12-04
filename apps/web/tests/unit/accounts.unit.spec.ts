import { describe, expect, it } from 'vitest'

import {
  coordinatorAccount,
  coordinatorChoices,
  createAccountHref,
  describeAccount,
  headAccount,
  headChoices,
  headFromChoice,
  newAccountHref,
  officesForProgrammes,
  parseFor,
  programmesOfOffices,
  type DepartmentRef,
  type OfficeRef,
  type ProgrammeRef,
} from '../../src/governance/accounts'

const physics: DepartmentRef = { id: 1, name: 'Department of Physics', office: 'Department of Physics', published: true }
const maths: DepartmentRef = { id: 2, name: 'Department of Mathematics and Statistics', office: 'department of mathematics and statistics', published: true }
const draftDept: DepartmentRef = { id: 3, name: 'Department of Botany', office: 'Department of Botany', published: false }
const depts = [physics, maths, draftDept]

const bsPhysics: ProgrammeRef = { id: 10, name: 'BS Physics', departmentId: 1, office: 'Department of Physics' }
const bsMaths: ProgrammeRef = { id: 11, name: 'BS Mathematics', departmentId: 2, office: 'department of mathematics and statistics' }
const bsStats: ProgrammeRef = { id: 12, name: 'BS Statistics', departmentId: 2, office: 'department of mathematics and statistics' }
const progs = [bsPhysics, bsMaths, bsStats]

describe('what a new account holds (slice 3av)', () => {
  it('a head of a department is an Approver with the department office, lower-case, and no programmes', () => {
    expect(headAccount(physics)).toEqual({ role: 'approver', offices: ['department of physics'], programmes: [] })
  })
  it('a coordinator is an Editor with the programme and the department office', () => {
    expect(coordinatorAccount(bsStats)).toEqual({
      role: 'editor',
      offices: ['department of mathematics and statistics'],
      programmes: [12],
    })
  })
  it('a coordinator of programmes in two departments gets both offices, once each', () => {
    expect(officesForProgrammes([bsPhysics, bsMaths, bsStats])).toEqual([
      'department of physics',
      'department of mathematics and statistics',
    ])
  })
})

describe('what an account opens (slice 3av)', () => {
  it('a head account opens the department whose office it holds, whatever the case or spacing', () => {
    const t = describeAccount({ role: 'approver', offices: ['  DEPARTMENT of   Physics '] }, depts, progs)
    expect(t.kind).toBe('head')
    expect(t.title).toBe('Head of Department of Physics')
    expect(t.opens).toEqual([{ collection: 'departments', id: 1, name: 'Department of Physics' }])
    expect(t.problems).toEqual([])
  })

  it('warns when the department is still a draft, because its head could not open it', () => {
    const t = describeAccount({ role: 'approver', offices: ['department of botany'] }, depts, progs)
    expect(t.kind).toBe('head')
    expect(t.problems.join(' ')).toMatch(/Department of Botany is still a draft/)
  })

  it('warns when the office matches no department (a typo), and says when that is fine', () => {
    const t = describeAccount({ role: 'approver', offices: ['dept of fizzics'] }, depts, progs)
    expect(t.kind).toBe('office')
    expect(t.opens).toEqual([])
    expect(t.problems[0]).toMatch(/No department matches dept of fizzics/)
    expect(t.problems[0]).toMatch(/central office/)
  })

  it('asks for a department when a head has no office at all', () => {
    const t = describeAccount({ role: 'approver', offices: [] }, depts, progs)
    expect(t.problems).toEqual(['Choose the department this person leads, under Offices.'])
  })

  it('a coordinator account opens exactly the programme, whether the id is a number, a string or a record', () => {
    for (const programmes of [[10], ['10'], [{ id: 10 }]]) {
      const t = describeAccount({ role: 'editor', offices: ['department of physics'], programmes }, depts, progs)
      expect(t.kind).toBe('coordinator')
      expect(t.title).toBe('Coordinator of BS Physics')
      expect(t.opens).toEqual([{ collection: 'programmes', id: 10, name: 'BS Physics' }])
      expect(t.problems).toEqual([])
    }
  })

  it('tells the person the office will follow the programme when the form shows another one', () => {
    const t = describeAccount({ role: 'editor', offices: [], programmes: [11] }, depts, progs)
    expect(t.problems.join(' ')).toMatch(/office will be set to department of mathematics and statistics/)
  })

  it('names two programmes of one coordinator', () => {
    const t = describeAccount({ role: 'editor', offices: ['department of mathematics and statistics'], programmes: [11, 12] }, depts, progs)
    expect(t.title).toBe('Coordinator of BS Mathematics, BS Statistics')
    expect(t.opens).toHaveLength(2)
  })

  it('says so when a programme on the account cannot be found', () => {
    const t = describeAccount({ role: 'editor', offices: ['department of physics'], programmes: [10, 999] }, depts, progs)
    expect(t.opens).toHaveLength(1)
    expect(t.problems).toContain('A programme on this account could not be found. Choose it again.')
  })

  it('an Editor without programmes, a Contributor and the rest open no page', () => {
    expect(describeAccount({ role: 'editor', offices: ['department of physics'], programmes: [] }, depts, progs).title).toBe('Programme coordinator of department of physics')
    expect(describeAccount({ role: 'contributor' }, depts, progs)).toEqual({ kind: 'other', title: 'Contributor', opens: [], problems: [] })
    expect(describeAccount({ role: 'auditor' }, depts, progs).opens).toEqual([])
  })
})

describe('the prefilled account form address (slice 3av)', () => {
  it('builds and reads back the link', () => {
    const href = createAccountHref('/admin', 'coordinator', 12)
    expect(href).toBe('/admin/collections/users/create?for=coordinator:12')
    expect(parseFor('coordinator:12')).toEqual({ kind: 'coordinator', id: '12' })
    expect(parseFor('head:7')).toEqual({ kind: 'head', id: '7' })
  })
  it('refuses anything else, so the address can never carry a role', () => {
    for (const bad of [undefined, '', 'admin:1', 'head:', 'head:1;drop', 'role=platformAdmin', 'head:../1', ['head:1'], 5])
      expect(parseFor(bad), String(bad)).toBeNull()
  })
})

describe('the Accounts menu links and their dropdowns (slice 3bd)', () => {
  it('links to a blank form for each of the three kinds, and reads them back', () => {
    expect(newAccountHref('/admin', 'head')).toBe('/admin/collections/users/create?for=head')
    expect(newAccountHref('/admin', 'coordinator')).toBe('/admin/collections/users/create?for=coordinator')
    expect(newAccountHref('/admin', 'contributor')).toBe('/admin/collections/users/create?for=contributor')
    expect(parseFor('head')).toEqual({ kind: 'head', id: null })
    expect(parseFor('coordinator')).toEqual({ kind: 'coordinator', id: null })
    expect(parseFor('contributor')).toEqual({ kind: 'contributor', id: null })
    // a contributor never takes an id, and nothing else gets through
    for (const bad of ['contributor:1', 'platformAdmin', 'approver', 'head;x', 'Head'])
      expect(parseFor(bad), bad).toBeNull()
  })

  const registrar: OfficeRef = { id: 5, name: 'Registrar', office: 'registrar' }
  const finance: OfficeRef = { id: 6, name: 'Finance Office', office: ' Finance  Office ' }
  const untitled: DepartmentRef = { id: 9, name: '#9', office: 'it directorate', published: false }

  it('lists every named department, then every named office, and marks a draft', () => {
    const out = headChoices([maths, draftDept, physics, untitled], [registrar, finance])
    expect(out.map((c) => `${c.group}|${c.label}`)).toEqual([
      'Departments|Department of Botany (draft)',
      'Departments|Department of Mathematics and Statistics',
      'Departments|Department of Physics',
      'Offices|Finance Office',
      'Offices|Registrar',
    ])
    expect(out[0].value).toBe('departments:3')
    expect(out[3].value).toBe('offices:6')
  })

  it('turns a chosen page into a head account holding that page’s office', () => {
    expect(headFromChoice('departments:1', depts, [registrar])).toEqual({
      role: 'approver',
      offices: ['department of physics'],
      programmes: [],
    })
    expect(headFromChoice('offices:6', depts, [registrar, finance])).toMatchObject({
      role: 'approver',
      offices: ['finance office'],
    })
    // nothing found, a type that is not a page, or a page whose office is empty gives no account
    expect(headFromChoice('departments:404', depts, [])).toBeNull()
    expect(headFromChoice('users:1', depts, [])).toBeNull()
    expect(headFromChoice('offices:7', depts, [{ id: 7, name: 'Blank', office: '  ' }])).toBeNull()
  })

  it('lists every named programme under its department, those with no department last', () => {
    const orphan: ProgrammeRef = { id: 12, name: 'Diploma in Surveying', departmentId: null, office: '' }
    const blank: ProgrammeRef = { id: 13, name: '#13', departmentId: 1, office: '' }
    const out = coordinatorChoices([bsMaths, orphan, bsPhysics, blank], depts)
    expect(out.map((c) => `${c.group}|${c.label}|${c.value}`)).toEqual([
      'Department of Mathematics and Statistics|BS Mathematics|11',
      'Department of Physics|BS Physics|10',
      'Other programmes|Diploma in Surveying|12',
    ])
  })
})

describe('programmes a head of department may make a coordinator for (slice 3bf)', () => {
  const mk = (id: number, name: string, office: string): ProgrammeRef => ({ id, name, departmentId: 1, office })
  const list = [mk(1, 'BS Software Engineering', 'Computer and Software Technology (DCST)'), mk(2, 'BS Physics', 'physics'), mk(3, 'BS Data Science', ' computer and software technology (dcst) ')]

  it('keeps only the programmes of the head’s own office', () => {
    expect(programmesOfOffices(list, ['computer and software technology (dcst)']).map((p) => p.id)).toEqual([1, 3])
  })
  it('keeps every programme for no limit, and none for a head with no office', () => {
    expect(programmesOfOffices(list, null)).toHaveLength(3)
    expect(programmesOfOffices(list, [])).toEqual([])
  })
})
