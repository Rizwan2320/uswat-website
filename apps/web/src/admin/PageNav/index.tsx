import type { ServerProps } from 'payload'
import React from 'react'

import {
  deskFor,
  loadAssignedPageLinks,
  loadPageLinks,
  type PageLink,
} from '../../governance/roleBoards'

import './index.scss'

/** Presentational and synchronous, so it can be rendered in a test. */
export function PageNavView({
  links,
  desk,
}: {
  links: PageLink[]
  desk: ReturnType<typeof deskFor>
}): React.ReactElement | null {
  // A contributor always gets the block, even with no page yet, so the menu is the short contributor menu either way.
  if (links.length === 0 && desk !== 'contributor') return null
  const label =
    desk === 'head'
      ? 'Your department page'
      : desk === 'contributor'
        ? links.length === 1
          ? 'Your page'
          : 'Your pages'
        : links.length > 1
          ? 'Your programme pages'
          : 'Your programme page'
  return (
    <nav
      className="page-nav"
      aria-label={label}
      data-head={desk === 'head' ? 'department' : undefined}
      data-contributor={desk === 'contributor' ? '' : undefined}
    >
      <p className="page-nav__label">{label}</p>
      {links.length === 0 ? (
        <p className="page-nav__empty">No page has been given to you yet. Ask the head of your department.</p>
      ) : null}
      <ul className="page-nav__list">
        {links.map((l) => (
          <li key={`${l.collection}-${l.id}`}>
            <a className="nav__link page-nav__link" href={l.href}>
              <span className="nav__link-label">{l.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * At the top of the left menu: the page a head or a coordinator runs, one link to everything on it
 * (slice 3as), the way "Home page content" is one link for the home page. Nothing for anyone else.
 */
export default async function PageNav({ payload, user }: ServerProps) {
  if (!user) return null
  const desk = deskFor(user as never)
  const links =
    desk === 'contributor'
      ? await loadAssignedPageLinks(payload, user as never)
      : await loadPageLinks(payload, user as never)
  return <PageNavView links={links} desk={desk} />
}
