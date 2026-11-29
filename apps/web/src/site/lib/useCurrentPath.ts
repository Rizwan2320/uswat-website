'use client'

import { usePathname } from 'next/navigation'
import { useSyncExternalStore } from 'react'

const noop = () => () => {}

/**
 * The page being shown, for the "current page" mark in the menus.
 * It is `null` on the server and during hydration, and the real path straight after. A menu that marked the page while
 * the server HTML was made would keep a wrong mark: the server can render the shared layout without the page's own path
 * (seen on the live site, where Home came out unmarked), and React does not repair attributes that differ at hydration.
 * Switching the mark on after hydration always shows the right one.
 */
export function useCurrentPath(): string | null {
  const pathname = usePathname()
  const hydrated = useSyncExternalStore(noop, () => true, () => false)
  return hydrated ? pathname : null
}
