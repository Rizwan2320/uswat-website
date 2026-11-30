'use client'

import { formatAdminURL } from 'payload/shared'
import { useConfig, useTranslation } from '@payloadcms/ui'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import React, { useEffect, useRef } from 'react'

import { parentPath, showBack, TOP_BAR_COPY } from './rules'

/** Up to two capital letters from a name or an email, for the round avatar. */
const initials = (who: string): string => {
  const first = (word: string): string => word.match(/\p{L}/u)?.[0] ?? ''
  const words = who
    .split('@')[0]!
    .split(/[\s._-]+/)
    .filter((w) => first(w) !== '')
  const letters =
    words.length > 1
      ? first(words[0]!) + first(words[1]!)
      : [...(words[0] ?? '').matchAll(/\p{L}/gu)]
          .slice(0, 2)
          .map((m) => m[0])
          .join('')
  return (letters || '?').toUpperCase()
}

/** Back and Sign out, always visible (slice 3ap). Sign out is Payload's own logout address. */
export function TopBarClient({ who }: { who: string }) {
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const ur = i18n?.language === 'ur'
  const t = (k: keyof typeof TOP_BAR_COPY) => TOP_BAR_COPY[k][ur ? 'ur' : 'en']

  const adminRoute = config.routes.admin
  const logout = formatAdminURL({ adminRoute, path: config.admin.routes.logout })
  const back = showBack(pathname, adminRoute)

  // Counts the screens opened inside the admin since this page was loaded. The browser's own history
  // length cannot say whether the step before is an admin screen, so it is not used.
  const moves = useRef(0)
  const last = useRef(pathname)
  useEffect(() => {
    if (last.current !== pathname) {
      moves.current += 1
      last.current = pathname
    }
  }, [pathname])

  const goBack = () => {
    // One step back when this tab has moved between admin screens; otherwise one level up,
    // so the button never leaves the admin and never does nothing.
    if (moves.current > 0) router.back()
    else router.push(parentPath(pathname, adminRoute))
  }

  return (
    <nav className="top-bar" aria-label={t('bar')} dir={ur ? 'rtl' : 'ltr'} lang={ur ? 'ur' : 'en'}>
      <span className="top-bar__left">
        {/* The crest and name, for when the side menu is a drawer (it holds them on a wide screen). */}
        <a className="top-bar__brand" href={adminRoute} aria-label={t('home')}>
          <Image src="/images/crest.png" alt="" width={40} height={40} className="top-bar__crest" />
          <span className="top-bar__brand-text">
            <strong>UOS</strong>
            <span>{t('university')}</span>
          </span>
        </a>
        {back ? (
          <button
            type="button"
            className="top-bar__back"
            onClick={goBack}
            title={t('backTo')}
          >
            <span aria-hidden="true" className="top-bar__back-icon">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" focusable="false">
                <path d="m15 5-7 7 7 7" />
              </svg>
            </span>
            {t('back')}
          </button>
        ) : null}
      </span>
      <span className="top-bar__right">
        {who ? (
          <span className="top-bar__who" title={`${t('signedInAs')} ${who}`}>
            <span className="top-bar__avatar" aria-hidden="true">
              {initials(who)}
            </span>
            <span className="top-bar__name">
              <span className="top-bar__sr">{t('signedInAs')} </span>
              <strong>{who}</strong>
            </span>
          </span>
        ) : null}
        <a className="top-bar__btn top-bar__out" href={logout}>
          {t('signOut')}
        </a>
      </span>
    </nav>
  )
}
