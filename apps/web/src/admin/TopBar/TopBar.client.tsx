'use client'

import { formatAdminURL } from 'payload/shared'
import { useConfig, useNav, useTranslation } from '@payloadcms/ui'
import Image from 'next/image'
import { usePathname, useRouter } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { MENU_KEY, menuHidden, parentPath, showBack, TOP_BAR_COPY } from './rules'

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

/**
 * The side menu on a wide screen (slice 3bb). Payload closes its menu on any screen up to 1440 px wide, as a
 * drawer, and marks it inert (not clickable, not focusable). This design keeps the menu in view from 1025 px,
 * so on those screens the menu is opened again here, unless the person chose to hide it with the button.
 * The choice is kept in this browser only and survives a reload.
 */
function useSideMenu() {
  const { hydrated, navOpen, setNavOpen } = useNav()
  const [wide, setWide] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const q = window.matchMedia('(min-width: 1025px)')
    const sync = () => setWide(q.matches)
    sync()
    q.addEventListener('change', sync)
    try {
      setHidden(menuHidden(window.localStorage.getItem(MENU_KEY)))
    } catch {
      // storage can be blocked; the menu then simply stays shown
    }
    setReady(true)
    return () => q.removeEventListener('change', sync)
  }, [])

  // Keep the page's attribute in step, so the layout can leave room for the menu or not.
  useEffect(() => {
    if (ready) document.documentElement.dataset.adminMenu = hidden ? 'hidden' : 'shown'
  }, [ready, hidden])

  // Payload closes the menu once it has loaded; open it again, on a wide screen, unless it was hidden on purpose.
  useEffect(() => {
    if (ready && hydrated && wide && !hidden && !navOpen) setNavOpen(true)
  }, [ready, hydrated, wide, hidden, navOpen, setNavOpen])

  const toggle = useCallback(() => {
    const next = !hidden
    setHidden(next)
    setNavOpen(!next)
    try {
      window.localStorage.setItem(MENU_KEY, next ? 'hidden' : 'shown')
    } catch {
      // not saved; it still works for this visit
    }
  }, [hidden, setNavOpen])

  return { hidden, toggle }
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
  const menu = useSideMenu()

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
        <button
          type="button"
          className="top-bar__menu"
          onClick={menu.toggle}
          aria-expanded={!menu.hidden}
          title={menu.hidden ? t('showMenu') : t('hideMenu')}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" focusable="false" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          <span className="top-bar__sr">{menu.hidden ? t('showMenu') : t('hideMenu')}</span>
        </button>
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
