import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { WelcomeBand } from '../../src/admin/EditorDashboard/WelcomeBand'
import type { QueueResult } from '../../src/governance/dashboardData'
import type { BoardItem, Desk } from '../../src/governance/roleBoards'

const q = (key: QueueResult['key'], title: string, total: number): QueueResult => ({
  key,
  title,
  help: '',
  total,
  partial: false,
  items: [],
})
const queues = [
  q('review', 'Waiting for review', 3),
  q('toPublish', 'Approved, ready to publish', 0),
  q('myDrafts', 'My drafts', 30),
  q('stale', 'Needs a fresh check', 2),
  q('sentByMe', 'I sent for review', 5),
]
const render = (desk: Desk, over: Partial<Parameters<typeof WelcomeBand>[0]> = {}) =>
  renderToStaticMarkup(
    createElement(WelcomeBand, { desk, name: 'Ahmed Khan', board: [], queues, ...over }),
  )
const dept: BoardItem = {
  collection: 'departments',
  id: 4,
  name: 'Department of Physics',
  stage: 'draft',
  verified: false,
  sentBackNote: null,
  updatedAt: '2026-11-10T08:00:00.000Z',
  href: '/admin/collections/departments/4',
  departmentName: '',
  liveHref: null,
  parts: [] as never,
  layoutHref: '/admin/collections/departments/4#field-layout',
  layoutNote: 'Standard order',
}

describe('the welcome band and the count tiles (slice 3aw)', () => {
  it('greets the person by name and has one h1', () => {
    for (const desk of [
      'control',
      'readonly',
      'desk',
      'contributor',
      'head',
      'coordinator',
    ] as const) {
      const html = render(desk, { board: [dept] })
      expect(html, desk).toContain('Welcome, Ahmed Khan')
      expect((html.match(/<h1/g) ?? []).length, desk).toBe(1)
    }
  })

  it('shows the four counts that matter, with the numbers the dashboard already has', () => {
    const html = render('control')
    expect(html).toContain('Waiting for review')
    expect(html).toMatch(/dash-tile__count">30</)
    expect((html.match(/class="dash-tile"/g) ?? []).length).toBe(4)
  })

  it('does not make a tile of "I sent for review", which a contributor does not see', () => {
    expect(render('contributor')).not.toContain('I sent for review')
  })

  it('marks a zero so it can be drawn quieter', () => {
    expect(render('control')).toMatch(
      /data-zero=""[^>]*>(?:(?!<\/li>).)*Approved, ready to publish/,
    )
  })

  it('a head and a coordinator get the "for ..." heading as the title, not a general one', () => {
    const head = render('head', { board: [dept] })
    expect(head).toContain('Head of department dashboard')
    expect(head).toContain('Department of Physics')
    expect(head).not.toContain('Site overview')
    expect(render('control')).toContain('Site overview')
  })

  it('has no tiles and no list when there is nothing to count (a coordinator)', () => {
    const html = render('coordinator', { queues: [] })
    expect(html).not.toContain('dash-tiles')
  })

  it('an auditor is not told something needs their decision', () => {
    expect(render('readonly')).not.toContain('Needs a decision')
  })
})
