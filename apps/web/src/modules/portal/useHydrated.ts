'use client'
import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/**
 * False in the HTML the server sends and during hydration, true once React has taken the page over in the browser. A form that keeps its
 * text in React state must not take typing before then: React keeps what was typed into a field before hydration on screen but does not
 * know about it, so the checklist, autosave and the send button all work from the old text.
 * `useSyncExternalStore` gives the server snapshot while hydrating and the client snapshot right after, with no effect and no extra render pass.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false)
}
