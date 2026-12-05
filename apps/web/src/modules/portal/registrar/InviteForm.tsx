'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'

import { COPY } from '../copy'
import { cancelInvitation, inviteSomeone } from './actions'

const I = COPY.registrar.invite

type Shown = { to: string; text: string }
type Chosen = { name: string; sample: boolean; hasHead: boolean }

/** The invitation form. The link in a result lives only in this component's state: it is not stored, not in a URL, and goes when hidden. */
export function InviteForm({ fresh, departments }: { fresh: boolean; departments: { name: string; sample: boolean; hasHead: boolean }[] }) {
  const uid = useId()
  const router = useRouter()
  // A head can invite into one department only, so it is chosen for them.
  const only = departments.length === 1 ? departments[0].name : ''
  const [v, setV] = useState({ recordRef: '', email: '', name: '', department: only })
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [noHead, setNoHead] = useState<string | null>(null)
  const [shown, setShown] = useState<Shown | null>(null)
  const [copyMsg, setCopyMsg] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })

  function submit() {
    setError(null); setFieldError(null); setSentTo(null); setShown(null); setCopyMsg(null); setNoHead(null)
    start(async () => {
      try {
        const r = await inviteSomeone(v)
        if (r.ok) {
          if (r.noHead) setNoHead(v.department)
          setV({ recordRef: '', email: '', name: '', department: only })
          if (r.sent) setSentTo(r.to)
          else setShown({ to: r.to, text: r.text })
          return router.refresh()
        }
        if (r.error === 'invalid') setFieldError(r.field)
        setError(I.errors[r.error] ?? I.errors.generic)
      } catch {
        setError(I.errors.generic)
      }
    })
  }

  const field = (k: keyof typeof v, label: string, hint?: string, type = 'text') => {
    const id = `${uid}-${k}`
    const bad = fieldError === (k === 'recordRef' ? 'record' : k)
    return (
      <div className="portal-field">
        <label htmlFor={id}>{label}</label>
        <input id={id} name={k} type={type} value={v[k]} onChange={set(k)} maxLength={k === 'email' ? 254 : k === 'recordRef' ? 64 : 120} aria-invalid={bad ? true : undefined} aria-describedby={hint ? `${id}-hint` : undefined} data-testid={`invite-${k}`} autoComplete="off" />
        {hint ? <span id={`${id}-hint`} className="hint">{hint}</span> : null}
        {bad ? <span className="field-error" data-testid={`invite-${k}-error`}>{I.fieldErrors[k === 'recordRef' ? 'record' : k]}</span> : null}
      </div>
    )
  }

  const chosen: Chosen | undefined = departments.find((d) => d.name === v.department)
  const departmentField = () => {
    const id = `${uid}-department`
    const bad = fieldError === 'department'
    return (
      <div className="portal-field">
        <label htmlFor={id}>{I.department}</label>
        <select id={id} name="department" value={v.department} onChange={set('department')} aria-invalid={bad ? true : undefined} aria-describedby={chosen && !chosen.hasHead ? `${id}-nohead` : undefined} data-testid="invite-department">
          <option value="">{I.chooseDepartment}</option>
          {departments.map((d) => <option key={d.name} value={d.name}>{d.sample ? `${d.name} (${COPY.registrar.sampleBadge})` : d.name}</option>)}
        </select>
        {chosen && !chosen.hasHead ? <span id={`${id}-nohead`} className="hint" data-testid="invite-department-nohead">{I.noHeadHint}</span> : null}
        {bad ? <span className="field-error" data-testid="invite-department-error">{I.fieldErrors.department}</span> : null}
      </div>
    )
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shown?.text ?? '')
      setCopyMsg(I.copied)
    } catch {
      setCopyMsg(I.copyFailed)
    }
  }

  return (
    <>
      <form className="portal-card" onSubmit={(e) => { e.preventDefault(); submit() }} noValidate data-testid="invite-form">
        {fresh ? null : (
          <div className="portal-notice" role="note" data-testid="invite-needs-fresh">
            {I.needFresh} <Link className="portal-link" href="/portal/security">{I.needFreshLink}</Link>
          </div>
        )}
        {error ? <div className="portal-error" role="alert" data-testid="invite-error">{error}</div> : null}
        <div className="portal-form-grid">
          {field('name', I.name)}
          {field('email', I.email, undefined, 'email')}
          {departmentField()}
          {field('recordRef', I.record, I.recordHint)}
        </div>
        <div className="portal-actions">
          <button type="submit" className="portal-btn" disabled={!fresh || pending} data-testid="invite-submit">{pending ? I.working : I.button}</button>
        </div>
      </form>
      {sentTo ? <div className="portal-notice" role="status" data-testid="invite-sent">{I.sentTo(sentTo)}</div> : null}
      {noHead ? <div className="portal-notice" role="status" data-testid="invite-nohead">{I.noHeadNotice(noHead)}</div> : null}
      {shown ? (
        <section className="portal-card" aria-labelledby={`${uid}-result`} data-testid="invite-result">
          <h2 id={`${uid}-result`}>{I.resultTitle}</h2>
          <p>{I.notSent(shown.to)}</p>
          <pre className="portal-message" data-testid="invite-text" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{shown.text}</pre>
          <div className="portal-actions">
            <button type="button" className="portal-btn" onClick={copy} data-testid="invite-copy">{I.copy}</button>
            <button type="button" className="portal-btn" onClick={() => { setShown(null); setCopyMsg(null) }} data-testid="invite-hide">{I.done}</button>
            {copyMsg ? <span role="status" className="hint"> {copyMsg}</span> : null}
          </div>
        </section>
      ) : null}
    </>
  )
}

export function CancelButton({ id, fresh }: { id: string; fresh: boolean }) {
  const router = useRouter()
  const [msg, setMsg] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <>
      <button type="button" className="portal-btn" disabled={!fresh || pending} data-testid="invite-cancel" onClick={() => start(async () => {
        setMsg(null)
        try {
          const r = await cancelInvitation(id)
          if (r.ok) return router.refresh()
          setMsg(I.errors[r.error] ?? I.errors.generic)
        } catch {
          setMsg(I.errors.generic)
        }
      })}>{pending ? I.cancelling : I.cancel}</button>
      {msg ? <span role="alert" className="hint"> {msg}</span> : null}
    </>
  )
}
