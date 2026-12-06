import { NavGroup } from '@payloadcms/ui'
import type { ServerProps } from 'payload'
import React from 'react'

import { newAccountHref } from '../../governance/accounts'

import './index.scss'

/** What the three links say, and what each one is for, in plain words. */
export const ACCOUNT_LINKS = [
  {
    kind: 'head',
    label: 'Head of department or office',
    hint: 'Chooses a department or office page',
  },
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

/**
 * Presentational and synchronous, so it can be rendered in a test. A head of department or office is offered only
 * what they may give (coordinators and contributors of their own team); the platform admin is offered all three.
 */
export function AccountsNavView({
  adminRoute,
  forHead = false,
  isOpen = true,
}: {
  adminRoute: string
  forHead?: boolean
  /** Whether the group starts open; the person's last choice, kept in their preferences. */
  isOpen?: boolean
}): React.ReactElement {
  const createLinks = ACCOUNT_LINKS.filter((l) => !forHead || l.kind !== 'head')
  const existingLinks = EXISTING_LINKS.filter((l) => !forHead || l.kind !== 'head')
  return (
    <nav className="accounts-nav" aria-label="Accounts">
      {/* The same collapsible group as Content and Administration, drawn after them (slice 3bn); it remembers open or closed. */}
      <NavGroup label="Accounts" isOpen={isOpen}>
        <p className="accounts-nav__lead">Create an account for:</p>
        <ul className="accounts-nav__list">
          {createLinks.map((l) => (
            <li key={l.kind}>
              <a
                className="nav__link accounts-nav__link"
                href={newAccountHref(adminRoute, l.kind)}
                data-account={l.kind}
              >
                <span className="nav__link-label">{l.label}</span>
                <span className="accounts-nav__hint">{l.hint}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="accounts-nav__lead accounts-nav__existing-lead">Accounts already created:</p>
        <ul className="accounts-nav__list">
          {existingLinks.map((l) => (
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
      </NavGroup>
    </nav>
  )
}

/** Was the Accounts group left closed? Payload keeps this under the "nav" preference, per group label. */
async function accountsGroupIsOpen(
  payload: ServerProps['payload'],
  userId: unknown,
): Promise<boolean> {
  try {
    const found = await payload.find({
      collection: 'payload-preferences',
      where: {
        and: [
          { key: { equals: 'nav' } },
          { 'user.value': { equals: userId as string | number } },
          { 'user.relationTo': { equals: 'users' } },
        ],
      },
      limit: 1,
      depth: 0,
      pagination: false,
      overrideAccess: true,
    })
    const value = (
      found.docs[0] as { value?: { groups?: Record<string, { open?: boolean }> } } | undefined
    )?.value
    return value?.groups?.Accounts?.open ?? true
  } catch {
    return true
  }
}

/**
 * The Accounts section of the left menu (slice 3bd): ways to create an account, each opening the new-account form
 * with a dropdown of the pages it can be given. For a platform admin, and (slice 3bf) for a head of department or
 * office, who is offered coordinators and contributors only. The limits stay on the server.
 */
export default async function AccountsNav({ payload, user }: ServerProps) {
  const u = user as { id?: unknown; role?: string; offices?: unknown } | null
  if (!u) return null
  const adminRoute = payload.config.routes.admin
  const holdsOffice = Array.isArray(u.offices) && u.offices.length > 0
  const forAdmin = u.role === 'platformAdmin'
  const forHead = u.role === 'approver' && holdsOffice
  if (!forAdmin && !forHead) return null
  const isOpen = await accountsGroupIsOpen(payload, u.id)
  return <AccountsNavView adminRoute={adminRoute} forHead={forHead} isOpen={isOpen} />
}
