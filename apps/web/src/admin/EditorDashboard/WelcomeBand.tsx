import React from 'react'

import type { QueueResult } from '../../governance/dashboardData'
import type { BoardItem, Desk } from '../../governance/roleBoards'
import { ForHeading } from './AccountViews'

import './band.scss'

/**
 * The top of every dashboard (slice 3aw): a welcome band with the campus photo, and a row of tiles with
 * the numbers that matter to this person. Presentational and synchronous, so it can be rendered in a test.
 * The numbers are the dashboard's own queue totals; nothing here reads anything new.
 */

const TITLE: Record<Desk, { title: string; sub: string } | null> = {
  control: {
    title: 'Site overview',
    sub: 'Review and take action on the items below to keep the workflow moving.',
  },
  readonly: {
    title: 'Read-only overview',
    sub: 'You can read everything that is in progress. Nothing here needs your decision.',
  },
  desk: { title: 'Your writing desk', sub: 'Your drafts, and what came back to you.' },
  contributor: { title: 'Your writing desk', sub: 'Your drafts, and what came back to you.' },
  // A head and a coordinator get the "for ..." heading instead (slice 3av).
  head: null,
  coordinator: null,
}

/**
 * The tiles, in this order, whichever of these the person's dashboard has. At most four. "I sent for review" is
 * left out on purpose: a contributor's desk does not show it, so a tile for it would say something the desk does not.
 */
const TILE_ORDER = ['review', 'toPublish', 'sentBack', 'myDrafts', 'stale'] as const

type IconName = 'clock' | 'check' | 'file' | 'calendar' | 'back'
const ICON: Record<string, IconName> = {
  review: 'clock',
  toPublish: 'check',
  sentBack: 'back',
  myDrafts: 'file',
  stale: 'calendar',
}

function Icon({ name }: { name: IconName }): React.ReactElement {
  const common = {
    width: 26,
    height: 26,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  }
  switch (name) {
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      )
    case 'check':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12.5 2.8 2.8L16 9.5" />
        </svg>
      )
    case 'file':
      return (
        <svg {...common}>
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 13h6M9 17h6" />
        </svg>
      )
    case 'calendar':
      return (
        <svg {...common}>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16" />
        </svg>
      )
    case 'back':
      return (
        <svg {...common}>
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10a6 6 0 0 1 6 6v3" />
        </svg>
      )
  }
}

export function WelcomeBand({
  desk,
  name,
  board,
  queues,
}: {
  desk: Desk
  name?: string | null
  board: BoardItem[]
  queues: QueueResult[]
}): React.ReactElement {
  const words = TITLE[desk]
  const tiles = TILE_ORDER.map((k) => queues.find((q) => q.key === k))
    .filter((q): q is QueueResult => q !== undefined)
    .slice(0, 4)
  return (
    <>
      <div className="dash-band" data-desk={desk}>
        <div className="dash-band__text">
          {name ? (
            <p className="editor-dashboard__who dash-band__welcome">{`Welcome, ${name}`}</p>
          ) : null}
          {words ? (
            <>
              <h1 className="dash-band__title">{words.title}</h1>
              <p className="dash-band__sub">{words.sub}</p>
            </>
          ) : (
            <ForHeading desk={desk} board={board} />
          )}
        </div>
      </div>
      {tiles.length > 0 ? (
        <ul className="dash-tiles" aria-label="Counts at a glance">
          {tiles.map((q) => (
            <li key={q.key} className="dash-tile" data-zero={q.total === 0 ? '' : undefined}>
              <span className="dash-tile__icon">
                <Icon name={ICON[q.key] ?? 'file'} />
              </span>
              <span className="dash-tile__label">{q.title}</span>
              <span className="dash-tile__count">{q.total}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}
