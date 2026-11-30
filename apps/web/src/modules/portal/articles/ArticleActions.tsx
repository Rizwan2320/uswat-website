'use client'
/** The buttons on an article's page and in the list: take it back, delete a draft, take it off the website, send to the website again. */
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { COPY } from '../copy'
import { deleteArticle, resendArticle, unpublishArticle, withdrawArticle } from './actions'

const C = COPY.articles

type Kind = 'withdraw' | 'delete' | 'unpublish' | 'resend'

export default function ArticleActions({ id, can, fresh, redirectTo }: { id: string; can: Kind[]; fresh: boolean; redirectTo?: string }) {
  const router = useRouter()
  const [confirm, setConfirm] = useState<'delete' | 'unpublish' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function run(kind: Kind) {
    setError(null)
    start(async () => {
      try {
        const r = kind === 'withdraw' ? await withdrawArticle(id) : kind === 'delete' ? await deleteArticle(id) : kind === 'unpublish' ? await unpublishArticle(id) : await resendArticle(id)
        if ('error' in r && !r.ok) return setError(C.errors[r.error as string] ?? C.errors.generic)
        if (kind === 'resend' && !r.ok) return setError(C.siteFailed)
        setConfirm(null)
        if (kind === 'delete') return router.push(redirectTo ?? '/portal/articles')
        router.refresh()
      } catch {
        setError(C.errors.generic)
      }
    })
  }

  return (
    <div className="portal-article-actions">
      {error ? <div className="portal-error" role="alert" data-testid="article-action-error">{error}</div> : null}
      {can.includes('unpublish') as boolean && !fresh ? (
        <div className="portal-notice" role="note">{C.needFresh} <Link className="portal-link" href="/portal/security">{C.needFreshLink}</Link></div>
      ) : null}
      <div className="portal-actions">
        {can.includes('withdraw') ? <button type="button" className="portal-btn secondary" disabled={pending} onClick={() => run('withdraw')} data-testid="withdraw">{C.withdraw}</button> : null}
        {can.includes('resend') ? <button type="button" className="portal-btn secondary" disabled={pending} onClick={() => run('resend')} data-testid="resend">{pending ? C.working : C.resend}</button> : null}
        {can.includes('unpublish') ? <button type="button" className="portal-btn secondary" disabled={pending || !fresh} aria-expanded={confirm === 'unpublish'} onClick={() => setConfirm('unpublish')} data-testid="unpublish">{C.unpublish}</button> : null}
        {can.includes('delete') ? <button type="button" className="portal-btn secondary" disabled={pending} aria-expanded={confirm === 'delete'} onClick={() => setConfirm('delete')} data-testid="delete">{C.remove}</button> : null}
      </div>
      {confirm ? (
        <div className="portal-card" role="group" aria-label={confirm === 'delete' ? C.removeSure : C.unpublishSure} data-testid="confirm-box">
          <p style={{ marginTop: 0 }}>{confirm === 'delete' ? C.removeSure : C.unpublishSure}</p>
          <div className="portal-actions">
            <button type="button" className="portal-btn danger" disabled={pending} onClick={() => run(confirm)} data-testid="confirm-yes">{pending ? C.working : confirm === 'delete' ? C.removeYes : C.unpublishYes}</button>
            <button type="button" className="portal-btn secondary" disabled={pending} onClick={() => setConfirm(null)} data-testid="confirm-no">{C.removeNo}</button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
