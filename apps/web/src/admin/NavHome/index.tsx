'use client'

import { useConfig, useTranslation } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'
import { usePathname } from 'next/navigation'
import React, { useEffect } from 'react'

const KEY = 'uos-admin-menu-tidied-v1'
const COPY = { en: 'Dashboard', ur: 'ڈیش بورڈ' } as const

/**
 * The "Dashboard" row at the top of the menu, as in the owner's mockup (slice 3aw), and two small helpers that
 * only press Payload's own section buttons, so the state is saved the way Payload saves it:
 *  - the first time someone opens the admin in a browser, every section they are not inside is folded, so the
 *    menu reads as the mockup's short list;
 *  - whatever page they are on, the section that holds it is opened, so the menu always shows where they are.
 * Every section can still be opened and closed by hand. The first-visit flag is per browser and optional.
 */
const inside = (pathname: string, link: HTMLAnchorElement): boolean => {
  const to = link.pathname.replace(/\/$/, '')
  return to !== '' && (pathname === to || pathname.startsWith(`${to}/`))
}

export default function NavHome(): React.ReactElement {
  const pathname = usePathname() ?? ''
  const { config } = useConfig()
  const { i18n } = useTranslation()
  const ur = i18n?.language === 'ur'
  const adminRoute = config.routes.admin
  const href = formatAdminURL({ adminRoute, path: '' as `/${string}` }) || adminRoute
  const active = pathname === adminRoute || pathname === `${adminRoute}/`

  useEffect(() => {
    let first = false
    try {
      first = !window.localStorage.getItem(KEY)
    } catch {
      first = false
    }
    let tries = 0
    let timer = 0
    let stopped = false
    // Payload saves each section's state with its own request that rewrites the whole record, so presses are
    // made one at a time, a moment apart; pressed together, only the last one would be kept.
    const press = (queue: HTMLButtonElement[]) => {
      const next = queue.shift()
      if (!next || stopped) return
      next.click()
      timer = window.setTimeout(() => press(queue), 350)
    }
    const tick = () => {
      tries += 1
      const groups = document.querySelectorAll<HTMLElement>('.nav .nav-group')
      if (groups.length === 0) {
        if (tries < 15) timer = window.setTimeout(tick, 200)
        return
      }
      const queue: HTMLButtonElement[] = []
      groups.forEach((group) => {
        const folded = group.classList.contains('nav-group--collapsed')
        // The page you are on is drawn by Payload as a plain box (not a link), so a box counts as "here".
        // Accounts is never "here": its links lead into the Users pages, and opening Users (or Administration, Users)
        // used to throw Accounts open. It opens and closes only when the person presses it (slice 3bn).
        const here =
          !group.closest('.accounts-nav') &&
          [...group.querySelectorAll<HTMLElement>('.nav__link')].some((el) =>
            el instanceof HTMLAnchorElement ? inside(pathname, el) : true,
          )
        const toggle = group.querySelector<HTMLButtonElement>('.nav-group__toggle')
        if (!toggle) return
        if (here && folded) queue.push(toggle)
        else if (!here && !folded && first) queue.push(toggle)
      })
      press(queue)
      if (first) {
        try {
          window.localStorage.setItem(KEY, '1')
        } catch {
          /* the flag is optional */
        }
      }
    }
    timer = window.setTimeout(tick, 150)
    return () => {
      stopped = true
      window.clearTimeout(timer)
    }
  }, [pathname])

  return (
    <a
      href={href}
      className={`nav-home${active ? ' nav-home--active' : ''}`}
      aria-current={active ? 'page' : undefined}
      dir={ur ? 'rtl' : undefined}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
        <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
      <span>{COPY[ur ? 'ur' : 'en']}</span>
    </a>
  )
}
