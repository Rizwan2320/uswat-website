'use client'

import { AnimateHeight, ChevronIcon, useNav } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

const KEY = 'uos-accounts-open-v1'

/**
 * The Accounts section of the menu, drawn like Payload's own sections (same markup and styles) but kept apart from
 * them (slice 3bq). It is shut until the person presses it, and the only thing that changes it is that press.
 * Payload's sections save their state in the account's preferences and the menu helper opens the section holding the
 * page you are on; Accounts used to share both, and opened by itself when another section or page was opened.
 * Here the choice lives in this browser only.
 */
export default function AccountsGroup({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}): React.ReactElement {
  const [collapsed, setCollapsed] = useState(true)
  const [animate, setAnimate] = useState(false)
  const { navOpen } = useNav()

  useEffect(() => {
    try {
      if (window.localStorage.getItem(KEY) === '1') setCollapsed(false)
    } catch {
      /* shut, as it starts */
    }
  }, [])

  const toggle = () => {
    setAnimate(true)
    const next = !collapsed
    setCollapsed(next)
    try {
      window.localStorage.setItem(KEY, next ? '0' : '1')
    } catch {
      /* the choice is optional */
    }
  }

  return (
    <div
      className={['nav-group', label, collapsed ? 'nav-group--collapsed' : ''].filter(Boolean).join(' ')}
      id={`nav-group-${label}`}
    >
      <button
        className={`nav-group__toggle nav-group__toggle--${collapsed ? 'collapsed' : 'open'}`}
        onClick={toggle}
        tabIndex={navOpen ? 0 : -1}
        type="button"
        aria-expanded={!collapsed}
      >
        <div className="nav-group__label">{label}</div>
        <div className="nav-group__indicator">
          <ChevronIcon className="nav-group__indicator" direction={!collapsed ? 'up' : undefined} />
        </div>
      </button>
      <AnimateHeight duration={animate ? 200 : 0} height={collapsed ? 0 : 'auto'}>
        <div className="nav-group__content">{children}</div>
      </AnimateHeight>
    </div>
  )
}
