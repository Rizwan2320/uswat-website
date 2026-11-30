import type { ServerProps } from 'payload'
import React from 'react'

import { actorFromUser, normalizeOffice } from '../../governance/roles'
import { whoAmI } from '../../governance/whoAmI'

import './index.scss'

// Roles that write and send for review get a pencil; roles that run, decide or read get a shield.
const WRITES = new Set(['coordinator', 'editor', 'contributor'])

/**
 * A thin bar at the top of every admin screen saying who you are and what that means (slice 3ai).
 * Programme names are read with the person's own access; if that fails the bar still shows.
 */
export default async function RoleBanner({ payload, user, i18n }: ServerProps) {
  if (!user) return null
  const actor = actorFromUser(user as never)
  let names: string[] = []
  if (actor.kind === 'user' && (actor.programmes?.length ?? 0) > 0) {
    try {
      const res = await payload.find({
        collection: 'programmes',
        where: { id: { in: actor.programmes } },
        depth: 0,
        limit: 20,
        pagination: false,
        user: { ...user, collection: 'users' } as never,
        overrideAccess: false,
      })
      const rows = res.docs as unknown as {
        name?: unknown
        department?: unknown
      }[]
      // Say which department each programme is in (slice 3av), read by name only.
      const depIds = [
        ...new Set(
          rows
            .map((r) =>
              typeof r.department === 'object' && r.department
                ? (r.department as { id?: unknown }).id
                : r.department,
            )
            .filter((v): v is string | number => typeof v === 'string' || typeof v === 'number'),
        ),
      ]
      const depName = new Map<string, string>()
      if (depIds.length > 0) {
        const deps = await payload
          .find({
            collection: 'departments',
            where: { id: { in: depIds } },
            draft: true,
            depth: 0,
            limit: depIds.length,
            pagination: false,
            select: { name: true },
            overrideAccess: true,
          })
          .catch(() => ({ docs: [] as unknown[] }))
        for (const d of deps.docs as { id: string | number; name?: unknown }[])
          if (typeof d.name === 'string') depName.set(String(d.id), d.name)
      }
      const label = (r: (typeof rows)[number]): string => {
        const n = typeof r.name === 'string' ? r.name.trim() : ''
        const id =
          typeof r.department === 'object' && r.department
            ? (r.department as { id?: unknown }).id
            : r.department
        const dep = depName.get(String(id))
        return n && dep ? `${n} (${dep})` : n
      }
      names = rows.map(label).filter((n) => n !== '')
    } catch {
      names = []
    }
  }
  // A head's bar names the department whose office they hold, not just the office word (slice 3aq).
  let departments: string[] = []
  if (actor.kind === 'user' && actor.role === 'approver' && actor.offices.length > 0) {
    try {
      const res = await payload.find({
        collection: 'departments',
        depth: 0,
        limit: 200,
        pagination: false,
        user: { ...user, collection: 'users' } as never,
        overrideAccess: false,
      })
      departments = res.docs
        .filter((d) => {
          const o = (d as { governance?: { ownerOffice?: unknown } }).governance?.ownerOffice
          return typeof o === 'string' && actor.offices.includes(normalizeOffice(o))
        })
        .map((d) => (d as { name?: unknown }).name)
        .filter((n): n is string => typeof n === 'string' && n.trim() !== '')
    } catch {
      departments = []
    }
  }
  const me = whoAmI(actor, names, departments)
  const ur = i18n?.language === 'ur'
  return (
    <section
      className={`role-banner role-banner--${me.kind}`}
      aria-label={ur ? 'آپ کا کردار' : 'Your role'}
      dir={ur ? 'rtl' : 'ltr'}
      lang={ur ? 'ur' : 'en'}
    >
      <span className="role-banner__icon" aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          width="22"
          height="22"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          focusable="false"
        >
          {WRITES.has(me.kind) ? (
            <>
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
            </>
          ) : (
            <>
              <path d="M12 3 4 6v6c0 4.5 3.2 8 8 9 4.8-1 8-4.5 8-9V6z" />
              <path d="m9 12 2.2 2.2L15.5 10" />
            </>
          )}
        </svg>
      </span>
      <div className="role-banner__text">
        <span className="role-banner__sr">{ur ? me.title.ur : me.title.en}. </span>
        <span className="role-banner__head" aria-hidden="true">
          <strong className="role-banner__place">
            {me.place ? (ur ? me.place.ur : me.place.en) : ur ? me.role.ur : me.role.en}
          </strong>
          {me.place ? (
            <span className="role-banner__role">{ur ? me.role.ur : me.role.en}</span>
          ) : null}
        </span>
        <span className="role-banner__detail">{ur ? me.detail.ur : me.detail.en}</span>
      </div>
    </section>
  )
}
