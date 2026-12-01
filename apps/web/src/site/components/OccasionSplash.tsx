'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'

import type { EffectiveTheme } from '../../governance/specialDays'
import { useI18n } from './I18n'
import { Backdrop, Emblem, StarPattern } from './OccasionArt'
import styles from './OccasionSplash.module.css'

type Props = {
  /** Identifies this day and this year's run of it, so a visitor sees it once per occasion. */
  id: string
  /** The picture that covers the screen. Without one, the title and message are drawn on a decorated screen. */
  image: { src: string; width: number; height: number } | null
  title: string
  message: string
  cta: { label: string; href: string } | null
  theme: EffectiveTheme | null
  /** How long it stays, in seconds (already kept between 3 and 10). */
  seconds: number
  /** Milliseconds since 1970 after which it is not shown. */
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

const FADE_MS = 450

/** True when the picture has loaded within `ms`; false when it fails or is too slow. */
const preload = (src: string, ms: number) =>
  new Promise<boolean>((resolve) => {
    const img = new window.Image()
    const timer = setTimeout(() => resolve(false), ms)
    img.onload = () => {
      clearTimeout(timer)
      resolve(true)
    }
    img.onerror = () => {
      clearTimeout(timer)
      resolve(false)
    }
    img.src = src
  })

/* A full-screen greeting on a Major day: a picture covers the whole screen for a few seconds, then fades away by itself.
   Shown once to each visitor (remembered in the browser), only while the day lasts, a Skip button is always there, and
   Escape or a click closes it. A real modal dialog, so focus stays inside and returns to the page. Nothing is drawn until
   the browser has decided, so the first render equals the server's. A picture whose shape is close to the screen's covers
   it; a very different shape (a wide picture on a phone) is shown whole over a soft blurred copy, so words are never cut. */
export default function OccasionSplash({ id, image, title, message, cta, theme, seconds, until }: Props) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [phase, setPhase] = useState<'idle' | 'in' | 'out'>('idle')
  const [appeared, setAppeared] = useState(false)
  const [fit, setFit] = useState<'cover' | 'contain'>('cover')

  // Decide after a short moment, so the page has painted first. The picture is fetched before anything is drawn: a slow or
  // broken picture means no greeting at all, never an empty screen with the seconds already counting down.
  useEffect(() => {
    if (Date.now() >= until || seen(id)) return
    let cancelled = false
    const timer = setTimeout(async () => {
      if (Date.now() >= until || seen(id)) return
      if (image) {
        if (!(await preload(image.src, 6000)) || cancelled || Date.now() >= until || seen(id)) return
        const shape = Math.log(image.width / image.height / (window.innerWidth / window.innerHeight))
        setFit(Math.abs(shape) < 0.3 ? 'cover' : 'contain')
      }
      setPhase('in')
    }, 700)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [id, until, image])

  // Open the dialog, fade in, and count the seconds.
  useEffect(() => {
    const d = ref.current
    if (phase !== 'in' || !d) return
    if (!d.open) d.showModal()
    remember(id)
    const raf = requestAnimationFrame(() => setAppeared(true))
    const timer = setTimeout(() => setPhase('out'), seconds * 1000)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
    }
  }, [phase, id, seconds])

  // Fade out, then take it away.
  useEffect(() => {
    if (phase !== 'out') return
    const timer = setTimeout(() => {
      ref.current?.close()
      setAppeared(false)
      setPhase('idle')
    }, FADE_MS)
    return () => clearTimeout(timer)
  }, [phase])

  if (phase === 'idle') return null
  const skip = () => setPhase('out')
  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${phase === 'in' && appeared ? styles.shown : ''}`}
      aria-label={title || undefined}
      onCancel={(e) => {
        e.preventDefault()
        skip()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.skip !== undefined) skip()
      }}
    >
      {image ? (
        <div className={styles.stage} data-skip="">
          {fit === 'contain' ? (
            <Image src={image.src} alt="" fill sizes="100vw" unoptimized className={styles.blur} aria-hidden="true" />
          ) : null}
          <Image
            src={image.src}
            alt={title}
            fill
            sizes="100vw"
            priority
            unoptimized
            className={fit === 'cover' ? styles.cover : styles.contain}
            data-skip=""
          />
        </div>
      ) : (
        <div className={styles.plain} data-skip="">
          <StarPattern />
          <div className={styles.words}>
            <div className={styles.art}>
              <Backdrop theme={theme} />
            </div>
            {theme ? <Emblem theme={theme} className={styles.emblem} /> : null}
            {title ? <h2 className={styles.title}>{title}</h2> : null}
            <p className={styles.message}>{message}</p>
          </div>
        </div>
      )}
      <button type="button" className={styles.skip} onClick={skip}>
        <span>{t('Skip')}</span>
        <span aria-hidden="true">×</span>
      </button>
      {cta ? (
        <a className={`btn btn--gold ${styles.cta}`} href={cta.href} onClick={skip}>
          {cta.label === 'Read more' ? t('Read more') : cta.label}
        </a>
      ) : null}
      <span className={styles.bar} style={{ animationDuration: `${seconds}s` }} aria-hidden="true" />
    </dialog>
  )
}
