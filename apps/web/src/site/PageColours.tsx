import type { CSSProperties, ReactNode } from 'react'

import { paletteVars, type HomeColours } from '../governance/homePalette'

import { rel } from './organisation/shape'

/** The colours a head, coordinator or office head chose for a page: `pageContent.colours` of its record. */
export function coloursOf(doc: unknown): HomeColours | null {
  const pc = rel((doc as { pageContent?: unknown } | null | undefined)?.pageContent)
  const c = pc && typeof pc === 'object' ? (pc as { colours?: unknown }).colours : null
  return c && typeof c === 'object' ? (c as HomeColours) : null
}

/**
 * Style for the wrapper of a page body: the chosen colours as CSS variables, which every part of the page below it
 * reads. Nothing when no colour was chosen. Values are validated hex only (governance/homePalette.ts). The page's
 * own area gets the chosen background too, so no strip of the standard one shows between the sections.
 */
export function pageColourStyle(colours: HomeColours | null | undefined): CSSProperties | null {
  const vars = paletteVars(colours)
  if (Object.keys(vars).length === 0) return null
  return { ...(vars['--ivory'] ? { background: 'var(--ivory)' } : { display: 'contents' }), ...vars } as CSSProperties
}

/** The body of a department, programme or office page, in the colours chosen for it. The menu bar and footer are outside it. */
export default function PageColours({ doc, children }: { doc: unknown; children: ReactNode }) {
  const style = pageColourStyle(coloursOf(doc))
  return style ? <div style={style}>{children}</div> : <>{children}</>
}
