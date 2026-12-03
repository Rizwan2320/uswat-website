import React from 'react'

import type { CoordinatorRow, HeadRow } from '../../governance/accountBoard'
import type { BoardItem, Desk } from '../../governance/roleBoards'

/**
 * Which department or programme this dashboard is for, said first and plainly (slice 3av), and the two boards
 * that show who holds which page. Presentational and synchronous, so each can be rendered in a test.
 */

/** "Dashboard for ..." at the top of a head's and a coordinator's dashboard. */
export function ForHeading({
  desk,
  board,
}: {
  desk: Desk
  board: BoardItem[]
}): React.ReactElement | null {
  if (desk !== 'head' && desk !== 'coordinator') return null
  if (desk === 'head') {
    const names = board.filter((b) => b.collection === 'departments').map((b) => b.name)
    return (
      <header className="for-heading" data-for="department">
        <p className="for-heading__kind">Head of department dashboard</p>
        <h1 className="for-heading__name">
          {names.length > 0 ? names.join(', ') : 'No department is linked to this account yet'}
        </h1>
        {names.length === 0 ? (
          <p className="for-heading__note">
            Ask the platform admin (IT Directorate) to link your account to your department.
          </p>
        ) : null}
      </header>
    )
  }
  const programmes = board.filter((b) => b.collection === 'programmes')
  const departments = [...new Set(programmes.map((b) => b.departmentName).filter(Boolean))]
  return (
    <header className="for-heading" data-for="programme">
      <p className="for-heading__kind">Programme coordinator dashboard</p>
      <h1 className="for-heading__name">
        {programmes.length > 0
          ? programmes.map((b) => b.name).join(', ')
          : 'No programme is linked to this account yet'}
      </h1>
      {departments.length > 0 ? (
        <p className="for-heading__note">{`Department: ${departments.join(', ')}`}</p>
      ) : null}
      {programmes.length === 0 ? (
        <p className="for-heading__note">
          Ask your head of department to add your programme to your account.
        </p>
      ) : null}
    </header>
  )
}

/** Platform admin: every department with its head, or none yet, and a button that opens the filled-in form. */
export function HeadsBoard({ rows }: { rows: HeadRow[] }): React.ReactElement | null {
  if (rows.length === 0) return null
  const without = rows.filter((r) => r.heads.length === 0).length
  return (
    <section className="accounts" aria-labelledby="accounts-heads">
      <h2 id="accounts-heads" className="rd__title">
        Heads of department <span className="rd__count">{rows.length}</span>
      </h2>
      <p className="rd__help">
        {without === 0
          ? 'Every department has a head. Each head signs in to their own department page.'
          : `${without} of ${rows.length} departments have no head yet. Press Create head account: the form opens already set for that department. A department still in draft shows "Name and publish it first" instead.`}
      </p>
      <table className="accounts__table">
        <thead>
          <tr>
            <th scope="col">Department</th>
            <th scope="col">Head of department</th>
            <th scope="col">Programmes</th>
            <th scope="col">
              <span className="accounts__sr">Account</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={String(r.departmentId)} data-has-head={r.heads.length > 0 ? 'yes' : 'no'}>
              <th scope="row">
                <a href={r.href}>{r.name}</a>
                {r.published ? null : <span className="rd__chip rd__chip--draft">Draft</span>}
              </th>
              <td>
                {r.heads.length === 0 ? (
                  <span className="accounts__none">No head yet</span>
                ) : (
                  <ul className="accounts__people">
                    {r.heads.map((h) => (
                      <li key={String(h.id)}>
                        <a href={`/admin/collections/users/${h.id}`}>{h.name}</a>
                        <span className="rd__meta">{h.email}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </td>
              <td>{`${r.programmes} ${r.programmes === 1 ? 'programme' : 'programmes'}, ${r.coordinators} ${r.coordinators === 1 ? 'coordinator' : 'coordinators'}`}</td>
              <td>
                {r.published ? (
                  <a className="rd__action" href={r.createHref}>
                    {r.heads.length === 0 ? 'Create head account' : 'Add another head'}
                  </a>
                ) : (
                  // A draft has no page a head could open, and a blank one shares its office with the other blank
                  // drafts, so a head made for it would open them all. Publish it, with its name, first.
                  <a className="rd__action rd__action--quiet" href={r.href}>
                    Name and publish it first
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

/** A head: each programme of their department with its coordinator, or none yet. */
export function CoordinatorsBoard({
  rows,
  all = false,
}: {
  rows: CoordinatorRow[]
  /** The platform admin's view: every programme of every department, not one department's. */
  all?: boolean
}): React.ReactElement {
  return (
    <section className="accounts accounts--coordinators" aria-labelledby="accounts-coordinators">
      <h2 id="accounts-coordinators">
        {all ? 'Programme coordinators' : 'Coordinators of your programmes'}{' '}
        {all ? <span className="rd__count">{rows.length}</span> : null}
      </h2>
      {rows.length === 0 ? (
        <p className="rd__empty">
          {all
            ? 'There is no programme yet. Add one under Programmes, then create its coordinator here.'
            : 'Your department has no programme yet. Add one under Programmes, then create its coordinator here.'}
        </p>
      ) : (
        <ul className="accounts__list">
          {rows.map((r) => (
            <li key={String(r.programmeId)} data-has-coordinator={r.coordinators.length > 0 ? 'yes' : 'no'}>
              <p className="accounts__programme">
                <a href={r.href}>{r.name}</a>
                {all && r.departmentName ? <span className="rd__meta"> {r.departmentName}</span> : null}
              </p>
              {r.coordinators.length === 0 ? (
                <p className="accounts__none">No coordinator yet</p>
              ) : (
                <ul className="accounts__people">
                  {r.coordinators.map((c) => (
                    <li key={String(c.id)}>
                      <a href={`/admin/collections/users/${c.id}`}>{c.name}</a>
                      <span className="rd__meta">{c.email}</span>
                    </li>
                  ))}
                </ul>
              )}
              <a className="rd__action" href={r.createHref}>
                {r.coordinators.length === 0 ? 'Create coordinator account' : 'Add another coordinator'}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
