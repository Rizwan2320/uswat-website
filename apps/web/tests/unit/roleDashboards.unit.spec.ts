import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { DashboardView } from '../../src/admin/EditorDashboard/DashboardView'
import type { QueueResult } from '../../src/governance/dashboardData'
import { describeParts } from '../../src/governance/pageSections'
import { deskFor, type BoardItem } from '../../src/governance/roleBoards'

const q = (
  key: QueueResult['key'],
  title: string,
  total = 0,
  titles: string[] = [],
): QueueResult => ({
  key,
  title,
  help: `${title} help`,
  total,
  partial: false,
  items: titles.map((t, i) => ({
    collection: 'notices',
    collectionLabel: 'Notices',
    id: i + 1,
    title: t,
    updatedAt: '2026-11-10T08:00:00.000Z',
    href: `/admin/collections/notices/${i + 1}`,
  })),
})

const prog = (over: Partial<BoardItem> = {}): BoardItem => ({
  collection: 'programmes',
  id: 5,
  name: 'Software Engineering',
  stage: 'draft',
  verified: false,
  sentBackNote: null,
  updatedAt: '2026-11-10T08:00:00.000Z',
  href: '/admin/collections/programmes/5',
  departmentName: 'Department of Computer and Software Technologies',
  liveHref: null,
  parts: describeParts('programmes', {}),
  layoutHref: '/admin/collections/programmes/5#field-layout',
  layoutNote: 'Standard order',
  ...over,
})

const render = (props: Parameters<typeof DashboardView>[0]) =>
  renderToStaticMarkup(createElement(DashboardView, props))

describe('which dashboard each person gets (slice 3am)', () => {
  it('is decided by role, and a coordinator is an Editor with programmes', () => {
    expect(deskFor({ id: 1, role: 'platformAdmin' })).toBe('control')
    expect(deskFor({ id: 1, role: 'siteManager' })).toBe('control')
    expect(deskFor({ id: 1, role: 'auditor' })).toBe('readonly')
    expect(deskFor({ id: 1, role: 'approver' })).toBe('head')
    expect(deskFor({ id: 1, role: 'editor' })).toBe('desk')
    expect(deskFor({ id: 1, role: 'editor', programmes: [5] })).toBe('coordinator')
    expect(deskFor({ id: 1, role: 'contributor' })).toBe('contributor')
  })

  it('the five screens are built differently, not the same grid with other lists', () => {
    const queues = [q('review', 'Waiting for review', 1, ['A notice']), q('myDrafts', 'My drafts')]
    const roots = (
      ['control', 'readonly', 'head', 'coordinator', 'desk', 'contributor'] as const
    ).map((desk) => render({ queues, desk, board: [prog()] }).match(/class="rd rd--(\w+)"/)?.[1])
    // control and readonly share the control room on purpose; everyone else has a layout of their own.
    expect(roots).toEqual(['control', 'control', 'head', 'coordinator', 'desk', 'desk'])
    expect(render({ queues, desk: 'control' })).toContain('<dl>')
    expect(render({ queues, desk: 'head' })).toContain('Your tray')
    expect(render({ queues, desk: 'coordinator', board: [prog()] })).toContain('rd__steps')
    expect(render({ queues, desk: 'desk' })).toContain('rd__columns')
  })
})

describe('control room (admin, site manager, auditor)', () => {
  const queues = [
    q('review', 'Waiting for review', 3, ['One', 'Two', 'Three']),
    q('toPublish', 'Approved, ready to publish', 1, ['Four']),
    q('stale', 'Needs a fresh check', 2),
  ]
  it('puts decisions first, the upkeep lists folded, and every count in a rail', () => {
    const html = render({ queues, desk: 'control' })
    expect(html).toContain('Needs a decision')
    expect(html.indexOf('Waiting for review')).toBeLessThan(html.indexOf('Needs a fresh check'))
    expect(html).toContain('<details>')
    expect(html).toContain('<dt>Needs a fresh check</dt><dd>2</dd>')
  })
  it('an auditor is not told something needs their decision', () => {
    const html = render({ queues, desk: 'readonly' })
    expect(html).toContain('Everything in progress')
    expect(html).not.toContain('Needs a decision')
  })
})

describe('head of department: a tray and the department page only (slice 3as)', () => {
  // Programme items are handed over on purpose: the head's desk must not list them.
  const board = [
    prog({
      collection: 'departments',
      id: 4,
      name: 'Computer Science',
      stage: 'published',
      href: '/d/4',
      layoutHref: '/d/4#field-layout',
    }),
    prog({ id: 5, name: 'Software Engineering', stage: 'in_review' }),
    prog({ id: 6, name: 'Artificial Intelligence', stage: 'approved', verified: false }),
  ]
  const html = render({
    queues: [q('review', 'Waiting for your review', 1, ['A notice'])],
    desk: 'head',
    board,
  })
  it('lists the tray and the one department page, with where it is and a way to edit all of it', () => {
    expect(html).toContain('Your tray')
    expect(html).toContain('Your department page')
    expect(html).toContain('Computer Science')
    expect(html).toContain('Edit the whole page')
    expect(html).toContain('href="/d/4"')
    expect(html).toContain('rd__chip--published">Live')
  })
  it('does not list programme pages: their coordinators edit them, and they reach the head through the tray', () => {
    expect(html).not.toContain('Software Engineering')
    expect(html).not.toContain('Artificial Intelligence')
    expect(html).not.toContain('/admin/collections/programmes/')
    expect(html).toContain('Programme pages are edited by their coordinators')
  })
  it('says what is missing when the page is approved but not verified', () => {
    const h = render({
      queues: [],
      desk: 'head',
      board: [prog({ collection: 'departments', stage: 'approved', verified: false })],
    })
    expect(h).toContain('mark it verified')
  })
  it('says an empty tray is empty, and that no department page is assigned', () => {
    const e = render({ queues: [q('review', 'Waiting for your review')], desk: 'head', board: [] })
    expect(e).toContain('Your tray is empty')
    expect(e).toContain('No department page is assigned to you yet')
    const onlyProgrammes = render({ queues: [], desk: 'head', board: [prog()] })
    expect(onlyProgrammes).toContain('No department page is assigned to you yet')
  })
})

describe('coordinator: one programme and its four steps', () => {
  const at = (b: Partial<BoardItem>) =>
    render({ queues: [], desk: 'coordinator', board: [prog(b)] })
  const current = (html: string) =>
    html.match(/<li data-state="now" aria-current="step">([^<]+)</)?.[1]

  it('marks the step the page is at, for every stage', () => {
    expect(current(at({ stage: 'draft' }))).toBe('Draft')
    expect(current(at({ stage: 'in_review' }))).toBe('With your head')
    expect(current(at({ stage: 'approved', verified: true }))).toBe('Approved')
    expect(current(at({ stage: 'published' }))).toBe('Live')
    expect((at({ stage: 'in_review' }).match(/data-state="done"/g) ?? []).length).toBe(1)
  })

  it('offers Publish only when the head approved and verified, and says what is missing otherwise', () => {
    expect(at({ stage: 'approved', verified: true })).toContain('Open it and press Publish')
    const waiting = at({ stage: 'approved', verified: false })
    expect(waiting).not.toContain('press Publish')
    expect(waiting).toContain('has not marked it verified')
  })

  it('shows the head’s reason when a draft was sent back, and not otherwise; and escapes it', () => {
    const back = at({ stage: 'draft', sentBackNote: '<b>Add the fee</b>' })
    expect(back).toContain('Edit and send again')
    expect(back).toContain('&lt;b&gt;Add the fee')
    expect(back).not.toContain('<b>Add')
    expect(at({ stage: 'draft' })).not.toContain('rd__sentback')
    expect(at({ stage: 'in_review', sentBackNote: 'old' })).not.toContain('rd__sentback')
  })

  it('tells a coordinator with no programme what to do', () => {
    expect(render({ queues: [], desk: 'coordinator', board: [] })).toContain(
      'Ask your head of department',
    )
  })
})

describe('writing desk', () => {
  const queues = [
    q('sentBack', 'Sent back to me'),
    q('myDrafts', 'My drafts', 1, ['Draft one']),
    q('sentByMe', 'I sent for review'),
  ]
  it('an editor has three columns, a contributor has no "sent for review" column', () => {
    expect(render({ queues, desk: 'desk' })).toContain('I sent for review')
    const c = render({ queues, desk: 'contributor' })
    expect(c).not.toContain('I sent for review')
    expect(c).toContain('Draft one')
  })
})

describe('the parts of a page, on the head and coordinator desks (slice 3ar)', () => {
  const filledDoc = {
    vision: 'A vision.',
    pageContent: { intro: 'A line.', labs: [{ title: 'A' }, { title: 'B' }], heroImage: 7 },
  }
  const dept = (over: Partial<BoardItem> = {}): BoardItem =>
    prog({
      collection: 'departments',
      id: 4,
      name: 'Computer and Software Technologies',
      stage: 'published',
      liveHref: '/academics/departments/dcst',
      parts: describeParts('departments', filledDoc),
      ...over,
    })

  it('a head sees a live link, how many parts are filled, and what the template fixes', () => {
    const html = render({ queues: [], desk: 'head', board: [dept()] })
    expect(html).toContain('href="/academics/departments/dcst"')
    expect(html).toContain('View the live page')
    expect(html).toContain('(opens in a new tab)')
    expect(html).toContain('4 of 12 parts filled')
    expect(html).toContain('2 rows')
    expect(html).toContain('Empty: the template shows its standard text')
    expect(html).toContain('set by the university template')
  })

  it('a head and a coordinator get a Page layout link to the field, with how the order reads now', () => {
    const head = render({
      queues: [],
      desk: 'head',
      board: [dept({ layoutHref: '/admin/collections/departments/4#field-layout', layoutNote: 'Your own order: 9 sections' })],
    })
    expect(head).toContain('href="/admin/collections/departments/4#field-layout"')
    expect(head).toContain('Page layout')
    expect(head).toContain('Your own order: 9 sections')
    const coordinator = render({ queues: [], desk: 'coordinator', board: [prog()] })
    expect(coordinator).toContain('href="/admin/collections/programmes/5#field-layout"')
    expect(coordinator).toContain('Standard order')
  })

  it('a page that is not live has no link to the public page', () => {
    const html = render({
      queues: [],
      desk: 'head',
      board: [dept({ stage: 'draft', liveHref: null })],
    })
    expect(html).not.toContain('View the live page')
    expect(html).toContain('Not live yet')
  })

  it('a coordinator sees their programme with the parts open, and only their own', () => {
    const html = render({ queues: [], desk: 'coordinator', board: [prog()] })
    expect(html).toContain('0 of 11 parts filled')
    expect(html).toContain('<details class="rd__parts" open="">')
    expect(html).toContain('Curriculum by semester')
    expect(html).toContain('Learning outcomes')
    expect(html).not.toContain('Research areas')
    expect(html).toContain('Not live yet')
  })
})

describe('no other desk shows the parts of a page or the live link (slice 3ar)', () => {
  it.each(['control', 'readonly', 'desk', 'contributor'] as const)(
    'the %s desk ignores a board it is handed',
    (desk) => {
      const board = [
        prog({
          collection: 'departments',
          stage: 'published',
          liveHref: '/academics/departments/dcst',
          parts: describeParts('departments', { vision: 'x' }),
        }),
        prog({ liveHref: '/academics/programmes/bs-computer-science' }),
      ]
      const html = render({ queues: [], desk, board })
      expect(html).not.toContain('parts filled')
      expect(html).not.toContain('View the live page')
      expect(html).not.toContain('set by the university template')
      expect(html).not.toContain('field-layout')
    },
  )
})
