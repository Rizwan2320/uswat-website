/**
 * Draws a block tree (markup-v1) with plain elements, copied from `modules/portal/articles/ArticleBlocks.tsx` as the portal's spec asks
 * (changes: the class is a CSS-module class passed in, and the reviewer-comment hook and anchors are dropped, since the public page has
 * neither). No HTML is ever set from the text, so a tree that passed `validateBlocks` cannot add markup. `headingOffset` pushes the
 * article's headings down so the page keeps one h1.
 */
import { createElement, type ReactNode } from 'react'

import type { Block, Inline } from '@/modules/portal/articles/markup'

function Inlines({ nodes }: { nodes: Inline[] }): ReactNode {
  return (
    <>
      {nodes.map((n, i) =>
        n.t === 'text' ? (
          n.v
        ) : n.t === 'strong' ? (
          <strong key={i}>
            <Inlines nodes={n.c} />
          </strong>
        ) : n.t === 'em' ? (
          <em key={i}>
            <Inlines nodes={n.c} />
          </em>
        ) : (
          <a key={i} href={n.href} rel="noopener noreferrer nofollow ugc">
            {n.v}
          </a>
        ),
      )}
    </>
  )
}

function One({ b, headingOffset }: { b: Block; headingOffset: number }) {
  if ('items' in b) {
    const items = b.items.map((it, j) => (
      <li key={j}>
        <Inlines nodes={it} />
      </li>
    ))
    return b.type === 'ul' ? <ul>{items}</ul> : <ol>{items}</ol>
  }
  if (b.type === 'h2' || b.type === 'h3') return createElement(`h${Math.min(6, (b.type === 'h2' ? 2 : 3) + headingOffset)}`, null, <Inlines nodes={b.c} />)
  if (b.type === 'quote')
    return (
      <blockquote>
        <p>
          <Inlines nodes={b.c} />
        </p>
      </blockquote>
    )
  return (
    <p>
      <Inlines nodes={b.c} />
    </p>
  )
}

export default function ArticleBlocks({ blocks, headingOffset = 0, className }: { blocks: Block[]; headingOffset?: number; className?: string }) {
  return (
    <div className={className}>
      {blocks.map((b, i) => (
        <One key={i} b={b} headingOffset={headingOffset} />
      ))}
    </div>
  )
}
