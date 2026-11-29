'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { COPY } from '../copy'
import { setDepartmentRole } from './actions'

const C = COPY.departments

/** Give or take the head and reviewer roles. The server decides; this only shows the answer. */
export default function RoleButtons({ subjectId, name, head, reviewer, fresh, canGrant }: { subjectId: string; name: string; head: boolean; reviewer: boolean; fresh: boolean; canGrant: boolean }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  function send(role: 'head' | 'reviewer', grant: boolean) {
    if (!grant && !window.confirm(`${name}: ${C.confirmRemove}`)) return
    setError(null)
    start(async () => {
      try {
        const r = await setDepartmentRole({ subjectId, role, grant })
        if (r.ok) return router.refresh()
        setError(C.errors[r.error] ?? C.errors.generic)
      } catch {
        setError(C.errors.generic)
      }
    })
  }
  const off = !fresh || pending
  return (
    <div>
      <div className="portal-actions" style={{ marginTop: 0 }}>
        {head ? (
          <button type="button" className="portal-btn secondary" disabled={off} onClick={() => send('head', false)} data-testid="head-remove" aria-label={`${C.removeHead}: ${name}`}>{pending ? C.working : C.removeHead}</button>
        ) : (
          <button type="button" className="portal-btn" disabled={off || !canGrant} onClick={() => send('head', true)} data-testid="head-make" aria-label={`${C.makeHead}: ${name}`}>{pending ? C.working : C.makeHead}</button>
        )}
        {reviewer ? (
          <button type="button" className="portal-btn secondary" disabled={off} onClick={() => send('reviewer', false)} data-testid="reviewer-remove" aria-label={`${C.removeReviewer}: ${name}`}>{C.removeReviewer}</button>
        ) : (
          <button type="button" className="portal-btn secondary" disabled={off || !canGrant} onClick={() => send('reviewer', true)} data-testid="reviewer-make" aria-label={`${C.makeReviewer}: ${name}`}>{C.makeReviewer}</button>
        )}
      </div>
      {error ? <div className="portal-error" role="alert" data-testid="role-error">{error}</div> : null}
    </div>
  )
}
