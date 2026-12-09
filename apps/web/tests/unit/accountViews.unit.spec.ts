import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { DashboardView } from '../../src/admin/EditorDashboard/DashboardView'
import type { CoordinatorRow, HeadRow } from '../../src/governance/accountBoard'
import { describeParts } from '../../src/governance/pageSections'
import type { BoardItem } from '../../src/governance/roleBoards'

const item = (over: Partial<BoardItem> = {}): BoardItem => ({
  collection: 'programmes',
  id: 5,
  name: 'BS Physics',
  stage: 'draft',
  verified: false,
  sentBackNote: null,
  updatedAt: '2026-11-10T08:00:00.000Z',
  href: '/admin/collections/programmes/5',
  departmentName: 'Department of Physics',
  liveHref: null,
  parts: describeParts('programmes', {}),
  layoutHref: '/admin/collections/programmes/5#field-layout',
  layoutNote: 'Standard order',
  ...over,
})
const render = (props: Parameters<typeof DashboardView>[0]) =>
  renderToStaticMarkup(createElement(DashboardView, props))

const headRow = (over: Partial<HeadRow> = {}): HeadRow => ({
  departmentId: 1,
  name: 'Department of Physics',
  published: true,
  href: '/admin/collections/departments/1',
  heads: [],
  programmes: 1,
  coordinators: 0,
  createHref: '/admin/collections/users/create?for=head:1',
  ...over,
})
const coordRow = (over: Partial<CoordinatorRow> = {}): CoordinatorRow => ({
  programmeId: 5,
  name: 'BS Physics',
  departmentName: 'Department of Physics',
  href: '/admin/collections/programmes/5',
  coordinators: [],
  createHref: '/admin/collections/users/create?for=coordinator:5',
  ...over,
})

describe('every dashboard says which page it is for (slice 3av)', () => {
  it('a head’s dashboard is headed with the department', () => {
    const html = render({
      queues: [],
      desk: 'head',
      board: [item({ collection: 'departments', name: 'Department of Physics', departmentName: '' })],
    })
    expect(html).toContain('Head of department dashboard')
    expect(html).toMatch(/<h1[^>]*>Department of Physics<\/h1>/)
  })

  it('a head with no department page is told to ask the platform admin, not shown a blank', () => {
    const html = render({ queues: [], desk: 'head', board: [] })
    expect(html).toContain('No department is linked to this account yet')
    expect(html).toContain('Ask the platform admin')
  })

  it('a coordinator’s dashboard names the programme and its department', () => {
    const html = render({ queues: [], desk: 'coordinator', board: [item()] })
    expect(html).toContain('Programme coordinator dashboard')
    expect(html).toMatch(/<h1[^>]*>BS Physics<\/h1>/)
    expect(html).toContain('Department: Department of Physics')
  })

  it('a coordinator with no programme is told to ask their head', () => {
    const html = render({ queues: [], desk: 'coordinator', board: [] })
    expect(html).toContain('No programme is linked to this account yet')
    expect(html).toContain('Ask your head of department')
  })

  it('the platform admin and others get no page heading (they run no single page)', () => {
    for (const desk of ['control', 'readonly', 'desk', 'contributor'] as const)
      expect(render({ queues: [], desk }), desk).not.toContain('for-heading')
  })
})

describe('the platform admin’s board of heads (slice 3av)', () => {
  it('shows a department with no head, says so, and links to the filled-in form', () => {
    const html = render({ queues: [{ key: 'review', title: 'a', help: '', total: 0, partial: false, items: [] }], desk: 'control', heads: [headRow()] })
    expect(html).toContain('No head yet')
    expect(html).toContain('1 of 1 departments have no head yet')
    expect(html).toContain('href="/admin/collections/users/create?for=head:1"')
    expect(html).toContain('Create head account')
  })

  it('shows the head’s name and email and offers another head instead of a first one', () => {
    const html = render({
      queues: [{ key: 'review', title: 'a', help: '', total: 0, partial: false, items: [] }],
      desk: 'control',
      heads: [headRow({ heads: [{ id: 9, name: 'Dr Ayesha', email: 'ayesha@example.test' }], coordinators: 2 })],
    })
    expect(html).toContain('Dr Ayesha')
    expect(html).toContain('ayesha@example.test')
    expect(html).toContain('Add another head')
    expect(html).not.toContain('No head yet')
    expect(html).toContain('Every department has a head')
    expect(html).toContain('1 programme, 2 coordinators')
  })

  it('marks a draft department, because its head cannot open it yet', () => {
    const html = render({ queues: [{ key: 'review', title: 'a', help: '', total: 0, partial: false, items: [] }], desk: 'control', heads: [headRow({ published: false })] })
    expect(html).toContain('rd__chip--draft')
  })

  it('draws nothing when there are no departments', () => {
    expect(render({ queues: [{ key: 'review', title: 'a', help: '', total: 0, partial: false, items: [] }], desk: 'control', heads: [] })).not.toContain('accounts-heads')
  })
})

describe('a head’s board of coordinators (slice 3av)', () => {
  it('lists each programme, with "No coordinator yet" and the filled-in link when there is none', () => {
    const html = render({ queues: [], desk: 'head', board: [], coordinators: [coordRow()] })
    expect(html).toContain('Coordinators of your programmes')
    expect(html).toContain('BS Physics')
    expect(html).toContain('No coordinator yet')
    expect(html).toContain('href="/admin/collections/users/create?for=coordinator:5"')
    expect(html).toContain('Create coordinator account')
  })

  it('shows the coordinator and offers another', () => {
    const html = render({
      queues: [],
      desk: 'head',
      board: [],
      coordinators: [coordRow({ coordinators: [{ id: 3, name: 'Mr Imran', email: 'imran@example.test' }] })],
    })
    expect(html).toContain('Mr Imran')
    expect(html).toContain('Add another coordinator')
    expect(html).not.toContain('No coordinator yet')
  })

  it('says what to do when the department has no programme yet', () => {
    const html = render({ queues: [], desk: 'head', board: [], coordinators: [] })
    expect(html).toContain('Your department has no programme yet')
  })

  it('a coordinator’s own dashboard has no board of accounts', () => {
    expect(render({ queues: [], desk: 'coordinator', board: [item()], coordinators: [coordRow()] })).not.toContain('accounts-coordinators')
  })
})
