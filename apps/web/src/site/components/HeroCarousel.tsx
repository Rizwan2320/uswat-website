'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'

import type { GreetingSlide, HeroContent, HeroSlide } from '../content/hero'
import type { SiteImage } from '../content/types'
import {
  ArrowRightIcon, BadgeIcon, BookIcon, CalendarIcon, CapIcon, DocumentIcon, DoubleChevronLeftIcon,
  DoubleChevronRightIcon, PauseIcon, PeopleIcon, PlayIcon,
} from './icons'
import { Backdrop, StarPattern } from './OccasionArt'
import SafeImage from './SafeImage'
import SiteLink from './SiteLink'
import styles from './HeroCarousel.module.css'

const AUTOPLAY_MS = 7000
const icons = { cap: CapIcon, document: DocumentIcon, book: BookIcon, calendar: CalendarIcon, people: PeopleIcon, badge: BadgeIcon }

/* Hero. Photographs on one side, the static headline (the tagline) and sub line on the other. The photograph and the
   two buttons change together, one slide every 7 s. Autoplay pauses on keyboard focus inside, when the tab is hidden
   and under prefers-reduced-motion; there is a visible pause/play button, previous/next (the small round buttons from
   the mockup), labelled dots, arrow keys and swipe. Inactive slides are aria-hidden and their buttons are inert. */
type Cta = HeroSlide['primary']
/* One entry of the slider: a normal slide (photo and two buttons) or a greeting for a special day (its own words, an
   optional photo, at most one button, and a time after which it goes away). */
type Item = { key: string; image: SiteImage | null; primary?: Cta; secondary?: Cta; greeting?: GreetingSlide }

export default function HeroCarousel({
  content,
  slides,
  greetings = [],
}: {
  content: HeroContent
  slides: HeroSlide[]
  greetings?: GreetingSlide[]
}) {
  const all: Item[] = useMemo(
    () => [
      ...greetings.map((g): Item => ({ key: `g${g.id}`, image: g.image, greeting: g })),
      ...slides.map((s, i): Item => ({ key: s.image.src || `s${i}`, image: s.image, primary: s.primary, secondary: s.secondary })),
    ],
    [greetings, slides],
  )
  /* A greeting leaves at its end time without a reload. `cut` is null until the browser has looked at the clock, so the
     first render matches the server (no mismatch); a timer then checks at once and again at the next end time. */
  const [cut, setCut] = useState<number | null>(null)
  useEffect(() => {
    const ends = all.map((i) => i.greeting?.until).filter((u): u is number => typeof u === 'number')
    if (ends.length === 0) return
    let timer: ReturnType<typeof setTimeout>
    const check = () => {
      const now = Date.now()
      setCut(now)
      const later = ends.filter((u) => u > now)
      if (later.length > 0) timer = setTimeout(check, Math.min(Math.min(...later) - now + 50, 2_000_000_000))
    }
    timer = setTimeout(check, 0)
    return () => clearTimeout(timer)
  }, [all])
  /* While a greeting that asks for it is showing, the normal slides are hidden; they come back when it ends. The first
     render (cut still null) applies the same rule, so it matches the server. */
  const items = useMemo(() => {
    const live = cut === null ? all : all.filter((i) => !i.greeting || i.greeting.until > cut)
    const only = live.some((i) => i.greeting?.only)
    return only ? live.filter((i) => i.greeting) : live
  }, [all, cut])
  const count = items.length
  const multi = count > 1

  const [rawIndex, setIndex] = useState(0)
  const index = count > 0 ? rawIndex % count : 0
  const [playing, setPlaying] = useState(true) // user intent
  const [focusIn, setFocusIn] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [reduced, setReduced] = useState(false)
  const down = useRef<number | null>(null)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    const vis = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', vis)
    return () => {
      mq.removeEventListener('change', sync)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])

  const rotating = multi && playing && !reduced && !focusIn && !hidden

  useEffect(() => {
    if (!rotating) return
    const id = window.setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY_MS)
    return () => window.clearInterval(id)
  }, [rotating, count, index]) // `index` restarts the timer after a manual change

  /* A manual change also clears the keyboard-focus pause, so the slideshow always resumes 7 s after the last click. */
  const go = useCallback((i: number) => { setFocusIn(false); setIndex(((i % count) + count) % count) }, [count])

  const onPointerDown = (e: PointerEvent) => { down.current = e.clientX }
  const onPointerUp = (e: PointerEvent) => {
    if (down.current === null || !multi) return
    const dx = e.clientX - down.current
    down.current = null
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1))
  }

  const anyMissing = slides.some((s) => !s.image.src)
  const greetingItems = items.filter((i) => i.greeting)

  return (
    <div
      /* Only keyboard focus pauses: a mouse click leaves focus on the button, which would stall autoplay for good. */
      onFocus={(e) => { if (e.target.matches(':focus-visible')) setFocusIn(true) }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocusIn(false) }}
      onKeyDown={(e) => {
        if (!multi) return
        if (e.key === 'ArrowRight') go(index + 1)
        if (e.key === 'ArrowLeft') go(index - 1)
      }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      className={styles.root}
    >
      {anyMissing ? <div className={styles.media} aria-hidden="true"><Ridge /></div> : null}

      {/* Photographs fill the far side of the hero, start after the text column and fade into the navy (a long mask). */}
      <div className={styles.photos} aria-live={rotating ? 'off' : 'polite'}>
        {items.map((s, i) => (
          <div
            key={s.key}
            className={styles.photo}
            data-active={i === index ? '' : undefined}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={i === index ? undefined : true}
          >
            {s.image ? (
              <SafeImage
                src={s.image.src}
                alt={s.image.alt}
                fill
                sizes="(max-width: 899px) 100vw, 62vw"
                priority={i === 0}
                className={styles.img}
                style={s.image.focus ? { objectPosition: s.image.focus } : undefined}
              />
            ) : (
              <div className={`${styles.plain} ${s.greeting ? styles[s.greeting.level] : ''}`} aria-hidden="true">
                {s.greeting && s.greeting.theme && s.greeting.theme !== 'calm' ? <StarPattern /> : null}
              </div>
            )}
          </div>
        ))}
        <div className={styles.shade} aria-hidden="true" />
      </div>

      <div className={`container ${styles.grid}`}>
        <div className={styles.text}>
          <p className={styles.eyebrow}>
            <span>{content.eyebrow}</span>
            <span className={styles.rule} aria-hidden="true" />
          </p>
          <h1 className={styles.title}>
            {content.lines.map((l) => (
              <span key={l.text + (l.accent ?? '')} className={styles.line}>
                {l.text}{' '}
                {l.accent ? <span className={styles.accent}>{l.accent}</span> : null}
              </span>
            ))}
          </h1>
          <p className={styles.sub}>{content.sub}</p>
          {greetingItems.length > 0 ? (
            <div className={styles.greetMob}>
              {items.map((s, i) => (s.greeting ? <GreetingCard key={s.key} g={s.greeting} active={i === index} /> : null))}
            </div>
          ) : null}

          <div className={styles.ctaStack}>
            {items.map((s, i) => {
              const active = i === index
              if (s.greeting) {
                return (
                  <div key={s.key} className={styles.ctas} data-active={active ? '' : undefined} inert={!active}>
                    {s.greeting.cta ? (
                      <SiteLink className="btn btn--gold" href={s.greeting.cta.href}>
                        {s.greeting.cta.label} <ArrowRightIcon className="btn-arrow" />
                      </SiteLink>
                    ) : null}
                  </div>
                )
              }
              const P = icons[s.primary!.icon ?? 'cap']
              const S = icons[s.secondary!.icon ?? 'document']
              return (
                <div key={s.key} className={styles.ctas} data-active={active ? '' : undefined} inert={!active}>
                  <SiteLink className="btn btn--gold" href={s.primary!.href}>
                    <P /> {s.primary!.label} <ArrowRightIcon className="btn-arrow" />
                  </SiteLink>
                  <SiteLink className="btn btn--outline-light" href={s.secondary!.href}>
                    <S /> {s.secondary!.label} <ArrowRightIcon className="btn-arrow" />
                  </SiteLink>
                </div>
              )
            })}
          </div>

          {multi ? (
            <div className={`${styles.controls} hero-controls`} role="group" aria-label="Slide controls">
              <button type="button" className={`${styles.round} ${styles.ghost}`} aria-label="Previous slide" onClick={() => go(index - 1)}>
                <DoubleChevronLeftIcon className="flip" />
              </button>
              <div className={styles.dots}>
                {items.map((s, i) => (
                  <button
                    key={s.key}
                    type="button"
                    className={styles.dotBtn}
                    aria-label={`Show slide ${i + 1} of ${count}`}
                    aria-current={i === index ? 'true' : undefined}
                    onClick={() => go(i)}
                  >
                    <span className={styles.dot} data-active={i === index ? '' : undefined} />
                  </button>
                ))}
              </div>
              <button type="button" className={`${styles.round} ${styles.solid}`} aria-label="Next slide" onClick={() => go(index + 1)}>
                <DoubleChevronRightIcon className="flip" />
              </button>
              <button
                type="button"
                className={`${styles.round} ${styles.ghost}`}
                aria-label={playing && !reduced ? 'Pause slideshow' : 'Play slideshow'}
                aria-pressed={!(playing && !reduced)}
                disabled={reduced}
                onClick={() => setPlaying((v) => !v)}
              >
                {playing && !reduced ? <PauseIcon /> : <PlayIcon />}
              </button>
            </div>
          ) : null}
        </div>
        {greetingItems.length > 0 ? (
          <div className={styles.greetDesk}>
            {items.map((s, i) => (s.greeting ? <GreetingCard key={s.key} g={s.greeting} active={i === index} /> : null))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

/* The words of a greeting slide: a headline and a short message. The same card is placed beside the photo on wide screens
   and under the sub line on narrow ones; only one of the two is displayed (CSS), and inactive ones are hidden. */
function GreetingCard({ g, active }: { g: GreetingSlide; active: boolean }) {
  return (
    <div className={`${styles.greet} ${styles[g.level]}`} data-art={g.theme && g.theme !== 'calm' ? '' : undefined} data-active={active ? '' : undefined} aria-hidden={active ? undefined : true}>
      <Backdrop theme={g.theme} />
      <p className={styles.greetHead}>{g.headline}</p>
      <p className={styles.greetMsg}>{g.message}</p>
    </div>
  )
}

/* Decorative mountain ridge shown behind the gradient when a slide has no photo yet. */
function Ridge() {
  return (
    <svg className={styles.ridge} viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
      <path d="M0 400V250l110-70 90 60 130-120 120 100 100-70 150 130 120-90 150 110 130-60V400Z" fill="rgb(252 250 244 / .06)" />
      <path d="M0 400V310l140-60 120 50 160-90 130 80 150-60 140 70 120-50 240 80V400Z" style={{ fill: 'color-mix(in srgb, var(--gold) 10%, transparent)' }} />
    </svg>
  )
}
