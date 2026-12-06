'use client'

import { usePathname } from 'next/navigation'
import React from 'react'

/** The one link in the Home Page section. Marked as the current page (the filled row) while its screen is open. */
export default function HomeLink({
  href,
  label,
}: {
  href: string
  label: string
}): React.ReactElement {
  const pathname = usePathname() ?? ''
  const here = pathname === href || pathname.startsWith(`${href}/`)
  return (
    <a
      className={`nav__link${here ? ' active' : ''}`}
      href={href}
      aria-current={here ? 'page' : undefined}
      data-home-content
    >
      <span className="nav__link-label">{label}</span>
    </a>
  )
}
