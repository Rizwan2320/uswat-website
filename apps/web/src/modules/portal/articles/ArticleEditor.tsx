'use client'
/**
 * The article form. It collects text and shows the server's answer; every rule is enforced on the server. The save carries the article id and
 * the revision this page was loaded at, so a second window cannot silently overwrite the first.
 */
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useState, useTransition } from 'react'

import { COPY } from '../copy'
import { saveArticle, submitArticle } from './actions'
import { splitKeywords } from './rules'
import { LIMITS, type ArticleLanguage } from './types'

const C = COPY.articles

type Initial = { id: string | null; rev: number | null; title: string; summary: string; body: string; language: ArticleLanguage; keywords: string[] }
type Errors = Record<string, string>

export default function ArticleEditor({ initial, locked, publishedNote }: { initial: Initial; locked: boolean; publishedNote: boolean }) {
  const uid = useId()
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [summary, setSummary] = useState(initial.summary)
  const [body, setBody] = useState(initial.body)
  const [language, setLanguage] = useState<ArticleLanguage>(initial.language)
  const [keywords, setKeywords] = useState(initial.keywords.join(', '))
  const [id, setId] = useState(initial.id)
  const [rev, setRev] = useState(initial.rev)
  const [errors, setErrors] = useState<Errors>({})
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [pending, start] = useTransition()
  const rtl = language === 'ur'

  const payload = () => ({ ...(id ? { id, rev } : {}), title, summary, body, language, keywords: splitKeywords(keywords) })

  function save(thenSubmit: boolean) {
    setMessage(null)
    setErrors({})
    start(async () => {
      try {
        const r = await saveArticle(payload())
        if (!r.ok) {
          if (r.error === 'invalid') setErrors(r.errors as Errors)
          setMessage({ kind: 'error', text: C.errors[r.error] ?? C.errors.generic })
          return
        }
        setId(r.id)
        setRev(r.rev)
        if (!thenSubmit) {
          setMessage({ kind: 'ok', text: C.saved })
          if (!initial.id) window.history.replaceState(null, '', `/portal/articles/${r.id}`)
          return
        }
        const s = await submitArticle({ id: r.id, rev: r.rev })
        if (s.ok) return router.push('/portal/articles?sent=1')
        if (s.error === 'invalid') setErrors(s.errors as Errors)
        setMessage({ kind: 'error', text: C.errors[s.error] ?? C.errors.generic })
        if (!initial.id) window.history.replaceState(null, '', `/portal/articles/${r.id}`)
      } catch {
        setMessage({ kind: 'error', text: C.errors.generic })
      }
    })
  }

  const field = (key: 'title' | 'summary' | 'body' | 'keywords') => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': `${uid}-${key}-hint${errors[key] ? ` ${uid}-${key}-err` : ''}`,
  })
  const err = (key: string) => (errors[key] ? <span id={`${uid}-${key}-err`} className="field-error" data-testid={`error-${key}`}>{C.fieldErrors[errors[key]!] ?? C.fieldErrors.invalid}</span> : null)
  const textProps = { lang: rtl ? 'ur' : undefined, dir: rtl ? ('rtl' as const) : undefined }

  return (
    <form className="portal-article-form" onSubmit={(e) => { e.preventDefault(); save(false) }} noValidate>
      {locked ? <div className="portal-notice" role="note" data-testid="locked-note">{C.lockedNote}</div> : null}
      {publishedNote ? <div className="portal-notice" role="note" data-testid="published-note">{C.publishedNote}</div> : null}
      {message ? <div className={message.kind === 'ok' ? 'portal-notice' : 'portal-error'} role={message.kind === 'ok' ? 'status' : 'alert'} data-testid="article-message">{message.text}</div> : null}
      <fieldset className="portal-article-fields" disabled={locked || pending}>
        <div className="portal-field">
          <label htmlFor={`${uid}-language`}>{C.labels.language}</label>
          <select id={`${uid}-language`} value={language} onChange={(e) => setLanguage(e.target.value as ArticleLanguage)}>
            <option value="en">{C.languages.en}</option>
            <option value="ur">{C.languages.ur}</option>
          </select>
        </div>
        <div className="portal-field">
          <label htmlFor={`${uid}-title`}>{C.labels.title}</label>
          <input id={`${uid}-title`} name="title" type="text" maxLength={LIMITS.title} value={title} onChange={(e) => setTitle(e.target.value)} {...textProps} {...field('title')} />
          <span id={`${uid}-title-hint`} className="hint">{C.hints.title} {C.counter([...title].length, LIMITS.title)}</span>
          {err('title')}
        </div>
        <div className="portal-field">
          <label htmlFor={`${uid}-summary`}>{C.labels.summary}</label>
          <textarea id={`${uid}-summary`} name="summary" rows={3} maxLength={LIMITS.summary} value={summary} onChange={(e) => setSummary(e.target.value)} {...textProps} {...field('summary')} />
          <span id={`${uid}-summary-hint`} className="hint">{C.hints.summary} {C.counter([...summary].length, LIMITS.summary)}</span>
          {err('summary')}
        </div>
        <div className="portal-field">
          <label htmlFor={`${uid}-body`}>{C.labels.body}</label>
          <textarea id={`${uid}-body`} name="body" rows={16} maxLength={LIMITS.bodyMax} value={body} onChange={(e) => setBody(e.target.value)} {...textProps} {...field('body')} />
          <span id={`${uid}-body-hint`} className="hint">{C.hints.body} {C.counter([...body].length, LIMITS.bodyMax)}</span>
          {err('body')}
        </div>
        <div className="portal-field">
          <label htmlFor={`${uid}-keywords`}>{C.labels.keywords}</label>
          <input id={`${uid}-keywords`} name="keywords" type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} {...field('keywords')} />
          <span id={`${uid}-keywords-hint`} className="hint">{C.hints.keywords}</span>
          {err('keywords')}
        </div>
      </fieldset>
      <div className="portal-actions">
        {locked ? null : (
          <>
            <button type="submit" className="portal-btn secondary" disabled={pending} data-testid="save-draft">{pending ? C.working : C.save}</button>
            <button type="button" className="portal-btn" disabled={pending} onClick={() => save(true)} data-testid="submit-article">{pending ? C.working : C.submit}</button>
          </>
        )}
        <Link className="portal-link" href="/portal/articles">{C.back}</Link>
      </div>
    </form>
  )
}
