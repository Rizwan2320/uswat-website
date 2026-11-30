'use client'

import Image from 'next/image'
import { useEffect, useState, type ReactNode } from 'react'

import type { EffectiveTheme } from '../../governance/specialDays'
import { Emblem } from './OccasionArt'
import styles from './OccasionLogo.module.css'

/* The crest in the top bar on a special day. The official crest is never edited: a "badge" adds a small emblem and a soft
   ring beside it, and a "custom" day shows a picture chosen in Admin instead of it. Both go back to the plain crest at the
   end time without a reload (same first-render-equals-server rule as BannerExpiry, so there is no hydration mismatch), and a
   custom picture that fails to load falls back to the crest. */
export default function OccasionLogo({
  until,
  kind,
  theme,
  image,
  size,
  children,
}: {
  until: number
  kind: 'badge' | 'custom'
  theme: EffectiveTheme
  image: { src: string; width: number; height: number } | null
  size: number
  children: ReactNode
}) {
  const [gone, setGone] = useState(false)
  const [broken, setBroken] = useState(false)

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const check = () => {
      const left = until - Date.now()
      if (left <= 0) setGone(true)
      else timer = setTimeout(check, Math.min(left, 2_000_000_000))
    }
    timer = setTimeout(check, 0)
    return () => clearTimeout(timer)
  }, [until])

  if (gone) return <>{children}</>

  if (kind === 'custom' && image && !broken) {
    return (
      <Image
        src={image.src}
        alt=""
        width={size}
        height={size}
        className={styles.custom}
        onError={() => setBroken(true)}
        priority
      />
    )
  }

  return (
    <span className={`${styles.wrap} ${theme === 'calm' ? styles.calm : ''}`} style={{ ['--size' as string]: `${size}px` }}>
      {children}
      <span className={styles.ring} aria-hidden="true" />
      <span className={styles.badge} aria-hidden="true">
        <Emblem theme={theme} className={styles.emblem} />
      </span>
    </span>
  )
}
