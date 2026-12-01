'use client'

import { useEffect, useRef, useState } from 'react'

import { useI18n } from './I18n'
import styles from './OccasionPopup.module.css'

type Props = {
  /** Identifies this day and this year's run of it, so a visitor sees it once per occasion. */
  id: string
  title: string
  message: string
  cta: { label: string; href: string } | null
  /** Milliseconds since 1970 after which the popup is not shown. */
  until: number
}

const key = (id: string) => `occasion-popup:${id}`
const seen = (id: string) => {
  try {
    return window.localStorage.getItem(key(id)) !== null
  } catch {
    return false
  }
}
const remember = (id: string) => {
  try {
    window.localStorage.setItem(key(id), '1')
  } catch {
    /* private window or blocked storage: it may show again next visit, which is harmless */
  }
}

/* A short popup on a Major day, shown once to each visitor (remembered in the browser) after a moment, and only while the
   day lasts. A real modal dialog: Escape closes it, focus stays inside, it returns focus to the page. Rendering nothing
   until the browser has decided keeps the first render equal to the server's. */
export default function OccasionPopup({ id, title, message, cta, until }: Props) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (Date.now() >= until || seen(id)) return
    const timer = setTimeout(() => {
      if (Date.now() >= until || seen(id)) return
      setOpen(true)
    }, 1200)
    return () => clearTimeout(timer)
  }, [id, until])

  useEffect(() => {
    const d = ref.current
    if (!open || !d || d.open) return
    d.showModal()
    remember(id)
  }, [open, id])

  if (!open) return null
  const close = () => {
    ref.current?.close()
    setOpen(false)
  }
  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby="occasion-popup-title"
      onClose={() => setOpen(false)}
      onClick={(e) => { if (e.target === e.currentTarget) close() }}
    >
      <div className={styles.card}>
        <button type="button" className={styles.close} onClick={close} aria-label={t('Close')}>×</button>
        {title ? <h2 id="occasion-popup-title" className={styles.title}>{title}</h2> : null}
        <p className={styles.message}>{message}</p>
        {cta ? (
          <a className="btn btn--gold" href={cta.href} onClick={close}>
            {cta.label === 'Read more' ? t('Read more') : cta.label}
          </a>
        ) : null}
      </div>
    </dialog>
  )
}
