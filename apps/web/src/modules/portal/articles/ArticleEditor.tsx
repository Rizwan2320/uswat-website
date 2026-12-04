'use client'
/**
 * The article editor (FP-28). A textarea with a formatting toolbar, a live preview made by the same safe renderer the public site can use,
 * autosave, counts, an outline and a "ready to send" checklist. It collects text and shows the server's answers; every rule is enforced on
 * the server. Saves carry the article id and the revision this window last saw, one at a time, so autosave and a manual save cannot overlap
 * and a second window cannot silently overwrite the first.
 */
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { COPY } from '../copy'
import { useHydrated } from '../useHydrated'
import { saveArticle, submitArticle } from './actions'
import ArticleBlocks from './ArticleBlocks'
import { countWords, isSafeHref, outline, parseMarkup, readingMinutes } from './markup'
import { insertLink, toggleLines, wrap, type Edit, type LineKind } from './markupEdit'
import { splitKeywords } from './rules'
import { LIMITS, TOPICS, type ArticleLanguage, type ArticleTopic } from './types'

const C = COPY.articles
const AUTOSAVE_MS = 2500

type Initial = { id: string | null; rev: number | null; title: string; summary: string; body: string; language: ArticleLanguage; topic: ArticleTopic | null; keywords: string[] }
type Errors = Record<string, string>
type Save = 'idle' | 'saving' | 'saved' | 'error' | 'stale'

export default function ArticleEditor({ initial, locked, publishedNote }: { initial: Initial; locked: boolean; publishedNote: boolean }) {
  const uid = useId()
  const router = useRouter()
  const [title, setTitle] = useState(initial.title)
  const [summary, setSummary] = useState(initial.summary)
  const [body, setBody] = useState(initial.body)
  const [language, setLanguage] = useState<ArticleLanguage>(initial.language)
  const [topic, setTopic] = useState<ArticleTopic | ''>(initial.topic ?? '')
  const [keywords, setKeywords] = useState(initial.keywords.join(', '))
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [errors, setErrors] = useState<Errors>({})
  const [message, setMessage] = useState<string | null>(null)
  const [save, setSave] = useState<Save>('idle')
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [sending, setSending] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkHref, setLinkHref] = useState('https://')
  const [linkError, setLinkError] = useState(false)
  const rtl = language === 'ur'
  /** The fields stay shut until React has taken the page over: text typed earlier stays on screen but the app never hears of it. */
  const hydrated = useHydrated()

  const ta = useRef<HTMLTextAreaElement>(null)
  const pendingSel = useRef<{ start: number; end: number } | null>(null)
  const idRef = useRef(initial.id)
  const revRef = useRef(initial.rev)
  const chain = useRef<Promise<boolean>>(Promise.resolve(true))
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const halted = useRef(false)
  /** The text as last saved (or as loaded): a change back to it is not a change, and a re-run of the effect on load saves nothing. */
  const savedKey = useRef<string | null>(null)
  const selection = useRef({ start: 0, end: 0 })

  const fields = { title, summary, body, language, topic: topic === '' ? null : topic, keywords: splitKeywords(keywords) }
  const latest = useRef(fields)
  useLayoutEffect(() => {
    latest.current = fields
    if (savedKey.current === null) savedKey.current = JSON.stringify(fields)
  })

  const blocks = useMemo(() => parseMarkup(body), [body])
  const words = useMemo(() => countWords(blocks), [blocks])
  const heads = useMemo(() => outline(blocks), [blocks])
  const chars = [...body].length

  const checks = [
    { key: 'title', ok: title.trim() !== '' },
    { key: 'summary', ok: summary.trim() !== '' },
    { key: 'topic', ok: topic !== '' },
    { key: 'body', ok: chars >= LIMITS.bodyMin },
  ] as const
  const missing = checks.filter((c) => !c.ok).length

  // ---- saving: one at a time, always the latest text, never while another save is running
  const persist = useCallback((): Promise<boolean> => {
    const run = async (): Promise<boolean> => {
      if (halted.current) return false
      const sent = latest.current
      const key = JSON.stringify(sent)
      setSave('saving')
      try {
        const r = await saveArticle({ ...(idRef.current ? { id: idRef.current, rev: revRef.current } : {}), ...sent })
        if (!r.ok) {
          if (r.error === 'invalid') setErrors(r.errors as Errors)
          if (r.error === 'stale' || r.error === 'locked' || r.error === 'unavailable') {
            halted.current = true
            setSave('stale')
          } else {
            setSave('error')
            setMessage(C.errors[r.error] ?? C.errors.generic ?? null)
          }
          return false
        }
        const first = idRef.current === null
        idRef.current = r.id
        revRef.current = r.rev
        if (first) window.history.replaceState(null, '', `/portal/articles/${r.id}`)
        savedKey.current = key
        if (JSON.stringify(latest.current) === key) setDirty(false)
        setSave('saved')
        setSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
        setErrors({})
        setMessage(null)
        return true
      } catch {
        setSave('error')
        return false
      }
    }
    chain.current = chain.current.then(run, run)
    return chain.current
  }, [])

  // Autosave: a pause after the last change; not for an empty new article; stops after a conflict.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    if (locked || halted.current) return
    if (JSON.stringify(fields) === savedKey.current) {
      setDirty(false)
      return
    }
    setDirty(true)
    if (idRef.current === null && title.trim() === '' && body.trim() === '' && summary.trim() === '') return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => void persist(), AUTOSAVE_MS)
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, summary, body, language, topic, keywords])

  // After a failed save, try again in a few seconds.
  useEffect(() => {
    if (save !== 'error') return
    const t = setTimeout(() => void persist(), 6000)
    return () => clearTimeout(t)
  }, [save, persist])

  // Leaving with unsaved changes asks first.
  useEffect(() => {
    if (!dirty || locked) return
    const h = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty, locked])

  async function send() {
    setMessage(null)
    setErrors({})
    setSending(true)
    try {
      if (timer.current) clearTimeout(timer.current)
      const ok = await persist()
      if (!ok || !idRef.current) return
      const s = await submitArticle({ id: idRef.current, rev: revRef.current })
      if (s.ok) {
        setDirty(false)
        router.push('/portal/articles?sent=1')
        return
      }
      if (s.error === 'invalid') setErrors(s.errors as Errors)
      setMessage(C.errors[s.error] ?? C.errors.generic ?? null)
    } catch {
      setMessage(C.errors.generic ?? null)
    } finally {
      setSending(false)
    }
  }

  // ---- toolbar
  useLayoutEffect(() => {
    if (pendingSel.current && ta.current) {
      ta.current.focus()
      ta.current.setSelectionRange(pendingSel.current.start, pendingSel.current.end)
      pendingSel.current = null
    }
  })
  const current = () => {
    const el = ta.current
    return { start: el?.selectionStart ?? selection.current.start, end: el?.selectionEnd ?? selection.current.end }
  }
  const apply = (fn: (text: string, start: number, end: number) => Edit) => {
    const { start, end } = current()
    const e = fn(body, start, end)
    pendingSel.current = { start: e.start, end: e.end }
    setBody(e.text)
    setTab('write')
  }
  const bold = () => apply((t, a, b) => wrap(t, a, b, '**'))
  const italic = () => apply((t, a, b) => wrap(t, a, b, '*'))
  const toggle = (k: LineKind) => apply((t, a, b) => toggleLines(t, a, b, k))
  function openLink() {
    selection.current = current()
    setLinkError(false)
    setLinkOpen(true)
  }
  function addLink() {
    if (!isSafeHref(linkHref.trim())) return setLinkError(true)
    const { start, end } = selection.current
    const e = insertLink(body, start, end, linkHref.trim())
    pendingSel.current = { start: e.start, end: e.end }
    setBody(e.text)
    setLinkOpen(false)
    setLinkHref('https://')
  }
  function onKey(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return
    const k = e.key.toLowerCase()
    if (k === 'b') { e.preventDefault(); bold() }
    else if (k === 'i') { e.preventDefault(); italic() }
    else if (k === 'k') { e.preventDefault(); openLink() }
  }

  const field = (key: 'title' | 'summary' | 'body' | 'keywords' | 'topic') => ({
    'aria-invalid': errors[key] ? true : undefined,
    'aria-describedby': `${uid}-${key}-hint${errors[key] ? ` ${uid}-${key}-err` : ''}`,
  })
  const err = (key: string) => (errors[key] ? <span id={`${uid}-${key}-err`} className="field-error" data-testid={`error-${key}`}>{C.fieldErrors[errors[key]!] ?? C.fieldErrors.invalid}</span> : null)
  const textProps = { lang: rtl ? 'ur' : undefined, dir: rtl ? ('rtl' as const) : undefined }
  const status =
    save === 'saving' ? C.autosave.saving : save === 'error' ? C.autosave.error : save === 'stale' ? C.autosave.stale : dirty ? C.autosave.unsaved : savedAt ? C.autosave.saved(savedAt) : ''

  return (
    <form className="portal-article-form" data-ready={hydrated ? 'true' : undefined} aria-busy={!hydrated || undefined} onSubmit={(e) => { e.preventDefault(); if (timer.current) clearTimeout(timer.current); void persist() }} noValidate>
      {!hydrated && !locked ? (
        <>
          <div className="portal-notice portal-loading" role="status" data-testid="editor-loading">{C.loading}</div>
          <noscript><div className="portal-notice" role="note" data-testid="editor-noscript">{C.noScript}</div></noscript>
        </>
      ) : null}
      {locked ? <div className="portal-notice" role="note" data-testid="locked-note">{C.lockedNote}</div> : null}
      {publishedNote ? <div className="portal-notice" role="note" data-testid="published-note">{C.publishedNote}</div> : null}
      {message ? <div className="portal-error" role="alert" data-testid="article-message">{message}</div> : null}
      <fieldset className="portal-article-fields" disabled={locked || !hydrated}>
        <div className="portal-article-meta">
          <div className="portal-field">
            <label htmlFor={`${uid}-language`}>{C.labels.language}</label>
            <select id={`${uid}-language`} value={language} onChange={(e) => setLanguage(e.target.value as ArticleLanguage)}>
              <option value="en">{C.languages.en}</option>
              <option value="ur">{C.languages.ur}</option>
            </select>
          </div>
          <div className="portal-field">
            <label htmlFor={`${uid}-topic`}>{C.labels.topic}</label>
            <select id={`${uid}-topic`} name="topic" value={topic} onChange={(e) => setTopic(e.target.value as ArticleTopic | '')} {...field('topic')}>
              <option value="">{C.topicChoose}</option>
              {TOPICS.map((t) => <option key={t} value={t}>{C.topics[t]}</option>)}
            </select>
            <span id={`${uid}-topic-hint`} className="hint">{C.hints.topic}</span>
            {err('topic')}
          </div>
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
          <div className="portal-editor-head">
            <label htmlFor={`${uid}-body`}>{C.labels.body}</label>
            <div role="tablist" aria-label={C.tabs.label} className="portal-tabs">
              <button type="button" role="tab" id={`${uid}-tab-write`} aria-selected={tab === 'write'} aria-controls={`${uid}-panel`} onClick={() => setTab('write')} data-testid="tab-write">{C.tabs.write}</button>
              <button type="button" role="tab" id={`${uid}-tab-preview`} aria-selected={tab === 'preview'} aria-controls={`${uid}-panel`} onClick={() => setTab('preview')} data-testid="tab-preview">{C.tabs.preview}</button>
            </div>
          </div>
          <div id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-${tab}`}>
            {tab === 'write' ? (
              <>
                <div className="portal-toolbar" role="toolbar" aria-label={C.toolbar.label}>
                  <button type="button" onClick={bold} title={`${C.toolbar.bold} (Ctrl+B)`} data-testid="tb-bold"><strong>{C.toolbar.bold}</strong></button>
                  <button type="button" onClick={italic} title={`${C.toolbar.italic} (Ctrl+I)`} data-testid="tb-italic"><em>{C.toolbar.italic}</em></button>
                  <button type="button" onClick={() => toggle('h2')} data-testid="tb-h2">{C.toolbar.h2}</button>
                  <button type="button" onClick={() => toggle('h3')} data-testid="tb-h3">{C.toolbar.h3}</button>
                  <button type="button" onClick={() => toggle('ul')} data-testid="tb-ul">{C.toolbar.ul}</button>
                  <button type="button" onClick={() => toggle('ol')} data-testid="tb-ol">{C.toolbar.ol}</button>
                  <button type="button" onClick={() => toggle('quote')} data-testid="tb-quote">{C.toolbar.quote}</button>
                  <button type="button" onClick={openLink} title={`${C.toolbar.link} (Ctrl+K)`} data-testid="tb-link">{C.toolbar.link}</button>
                </div>
                {linkOpen ? (
                  <div className="portal-linkform" role="group" aria-label={C.linkForm.label} data-testid="link-form">
                    <label htmlFor={`${uid}-href`}>{C.linkForm.label}</label>
                    <input id={`${uid}-href`} type="url" inputMode="url" value={linkHref} onChange={(e) => { setLinkHref(e.target.value); setLinkError(false) }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink() } if (e.key === 'Escape') setLinkOpen(false) }} aria-invalid={linkError || undefined} aria-describedby={`${uid}-href-hint`} autoFocus data-testid="link-href" />
                    <span id={`${uid}-href-hint`} className={linkError ? 'field-error' : 'hint'} data-testid={linkError ? 'link-error' : undefined}>{linkError ? C.linkForm.error : C.linkForm.hint}</span>
                    <span className="portal-actions">
                      <button type="button" className="portal-btn" onClick={addLink} data-testid="link-apply">{C.linkForm.apply}</button>
                      <button type="button" className="portal-btn secondary" onClick={() => setLinkOpen(false)}>{C.linkForm.cancel}</button>
                    </span>
                  </div>
                ) : null}
                <textarea
                  ref={ta}
                  id={`${uid}-body`}
                  name="body"
                  rows={18}
                  maxLength={LIMITS.bodyMax}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={onKey}
                  onSelect={(e) => { selection.current = { start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd } }}
                  {...textProps}
                  {...field('body')}
                />
              </>
            ) : (
              <div className="portal-preview" {...textProps} data-testid="preview">
                <p className="hint">{C.previewNote}</p>
                {title ? <h2 className="portal-preview-title">{title}</h2> : null}
                {blocks.length > 0 ? <ArticleBlocks blocks={blocks} headingOffset={1} /> : <p>{C.previewEmpty}</p>}
              </div>
            )}
          </div>
          <span id={`${uid}-body-hint`} className="hint">{C.hints.body} {C.counter(chars, LIMITS.bodyMax)}</span>
          {err('body')}
          <p className="portal-stats" data-testid="stats">
            <span data-testid="stat-words">{C.stats.words(words)}</span> · <span data-testid="stat-minutes">{C.stats.minutes(readingMinutes(words))}</span>
          </p>
          <details className="portal-help">
            <summary>{C.help.summary}</summary>
            <p>{C.help.intro}</p>
            <table>
              <tbody>{C.help.rows.map(([what, how]) => <tr key={what}><th scope="row">{what}</th><td><code>{how}</code></td></tr>)}</tbody>
            </table>
            <p>{C.help.note}</p>
          </details>
          <details className="portal-outline" open={heads.length > 0}>
            <summary>{C.outline.title}</summary>
            {heads.length === 0 ? <p>{C.outline.empty}</p> : <ol data-testid="outline" {...textProps}>{heads.map((h) => <li key={h.index} className={h.level === 3 ? 'sub' : undefined}>{h.text}</li>)}</ol>}
          </details>
        </div>

        <div className="portal-field">
          <label htmlFor={`${uid}-keywords`}>{C.labels.keywords}</label>
          <input id={`${uid}-keywords`} name="keywords" type="text" value={keywords} onChange={(e) => setKeywords(e.target.value)} {...field('keywords')} />
          <span id={`${uid}-keywords-hint`} className="hint">{C.hints.keywords}</span>
          {err('keywords')}
        </div>
      </fieldset>

      {locked ? null : (
        <section className="portal-checklist" aria-labelledby={`${uid}-check`} data-testid="checklist" data-ready={missing === 0}>
          <h2 id={`${uid}-check`}>{C.checklist.title}</h2>
          <ul>
            {checks.map((c) => <li key={c.key} data-done={c.ok} data-testid={`check-${c.key}`}><span aria-hidden="true">{c.ok ? '✓' : '○'}</span> {C.checklist.items[c.key]}<span className="portal-sr-only">{c.ok ? ' (done)' : ' (missing)'}</span></li>)}
          </ul>
          <p role="status" data-testid="checklist-status">{missing === 0 ? C.checklist.ready : C.checklist.notReady(missing)}</p>
          {missing === 0 && keywords.trim() === '' ? <p className="hint">{C.checklist.tip}</p> : null}
        </section>
      )}

      <div className="portal-actions">
        {locked ? null : (
          <>
            <button type="submit" className="portal-btn secondary" disabled={!hydrated || sending || save === 'saving'} data-testid="save-draft">{save === 'saving' && !sending ? C.working : C.save}</button>
            <button type="button" className="portal-btn" disabled={!hydrated || sending || missing > 0 || save === 'stale'} onClick={() => void send()} data-testid="submit-article">{sending ? C.working : C.submit}</button>
          </>
        )}
        <Link className="portal-link" href="/portal/articles" onClick={(e) => { if (dirty && !locked && !window.confirm(C.leaveSure)) e.preventDefault() }}>{C.back}</Link>
        <span className="portal-savestate" role="status" aria-live="polite" data-testid="save-state" data-state={save !== 'saving' && save !== 'error' && save !== 'stale' && dirty ? 'dirty' : save}>
          {status}
          {save === 'stale' ? <> <a className="portal-link" href="">{C.autosave.reload}</a></> : null}
        </span>
      </div>
    </form>
  )
}
