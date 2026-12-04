import type { ServerProps } from 'payload'
import React from 'react'

import { newAccountHref } from '../../governance/accounts'

import './index.scss'

/** What the three links say, and what each one is for, in plain words. */
export const ACCOUNT_LINKS = [
  { kind: 'head', label: 'Head of department or office', hint: 'Chooses a department or office page' },
  { kind: 'coordinator', label: 'Programme coordinator', hint: 'Chooses a programme page' },
  { kind: 'contributor', label: 'Contributor', hint: 'Chooses the pages they edit as drafts' },
] as const

/**
 * The accounts that already exist, one link per kind. Each opens the Users list filtered to that role, so the Role
 * column and the page it opens read in the same words as the create links. (Payload's own "group by" would head each
 * group with the raw role key, `approver`, which means nothing to the owner.)
 */
export const EXISTING_LINKS = [
  { kind: 'head', label: 'Heads of department or office', role: 'approver' },
  { kind: 'coordinator', label: 'Programme coordinators', role: 'editor' },
  { kind: 'contributor', label: 'Contributors', role: 'contributor' },
] as const

export const existingAccountsHref = (adminRoute: string, role: string): string =>
  `${adminRoute}/collections/users?where[or][0][and][0][role][equals]=${encodeURIComponent(role)}`

/** Presentational and synchronous, so it can be rendered in a test. */
export function AccountsNavView({ adminRoute }: { adminRoute: string }): React.ReactElement {
  return (
    <nav className="accounts-nav" aria-label="Accounts">
      <p className="accounts-nav__label">Accounts</p>
      <p className="accounts-nav__lead">Create an account for:</p>
      <ul className="accounts-nav__list">
        {ACCOUNT_LINKS.map((l) => (
          <li key={l.kind}>
            <a className="nav__link accounts-nav__link" href={newAccountHref(adminRoute, l.kind)} data-account={l.kind}>
              <span className="nav__link-label">{l.label}</span>
              <span className="accounts-nav__hint">{l.hint}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="accounts-nav__lead accounts-nav__existing-lead">Accounts already created:</p>
      <ul className="accounts-nav__list">
        {EXISTING_LINKS.map((l) => (
          <li key={l.kind}>
            <a
              className="nav__link accounts-nav__link"
              href={existingAccountsHref(adminRoute, l.role)}
              data-account-list={l.kind}
            >
              <span className="nav__link-label">{l.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/**
 * The Accounts section of the left menu (slice 3bd): three ways to create an account, each opening the new-account
 * form with a dropdown of the pages it can be given. For a platform admin only; the limits stay on the server.
 */
export default function AccountsNav({ payload, user }: ServerProps) {
  if (!user || (user as { role?: string }).role !== 'platformAdmin') return null
  return <AccountsNavView adminRoute={payload.config.routes.admin} />
}
