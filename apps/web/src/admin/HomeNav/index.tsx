import { NavGroup } from '@payloadcms/ui'
import type { ServerProps } from 'payload'
import React from 'react'

import { hiddenFromEditors } from '../../governance/adminMenu'
import { navGroupIsOpen } from '../navPrefs'

import { HOME_COPY } from './copy'
import HomeLink from './HomeLink'
import './index.scss'

/** Presentational, so it can be rendered in a test. */
export function HomeNavView({
  adminRoute,
  language = 'en',
  isOpen = true,
}: {
  adminRoute: string
  language?: string
  isOpen?: boolean
}): React.ReactElement {
  const copy = HOME_COPY[language === 'ur' ? 'ur' : 'en']
  return (
    <nav className="home-nav" aria-label={copy.section} dir={language === 'ur' ? 'rtl' : undefined}>
      <NavGroup label={copy.section} isOpen={isOpen}>
        <HomeLink href={`${adminRoute}/globals/home-content`} label={copy.link} />
      </NavGroup>
    </nav>
  )
}

/**
 * The Home Page section of the left menu (slice 3bn): the home page's own settings, apart from the sections for
 * records. Drawn after the Dashboard row, for the same people who saw "Home page content" before (admin, site
 * manager, auditor). The screen itself is unchanged and its access rules are too; only where it is listed.
 */
export default async function HomeNav({ payload, user, i18n }: ServerProps) {
  if (!user || hiddenFromEditors({ user })) return null
  const language = i18n?.language === 'ur' ? 'ur' : 'en'
  const isOpen = await navGroupIsOpen(payload, (user as { id?: unknown }).id, HOME_COPY[language].section)
  return <HomeNavView adminRoute={payload.config.routes.admin} language={language} isOpen={isOpen} />
}
