/**
 * Renders a block tree (markup-v1) with plain elements. No HTML is ever set from the text, so a tree that passed `validateBlocks` cannot
 * add markup. The same file is offered to the public site to copy. `headingOffset` lets a page that already has an h1 and h2s push the
 * article's headings down.
 */
import { createElement, Fragment, type ReactNode } from 'react'

import type { Block, Inline } from './markup'

function Inlines({ nodes }: { nodes: Inline[] }) {
  return (
    <>
      {nodes.map((n, i) =>
        n.t === 'text' ? (
          n.v
        ) : n.t === 'strong' ? (
          <strong key={i}><Inlines nodes={n.c} /></strong>
        ) : n.t === 'em' ? (
          <em key={i}><Inlines nodes={n.c} /></em>
        ) : (
          <a key={i} href={n.href} rel="noopener noreferrer nofollow ugc">{n.v}</a>
        ),
      )}
    </>
  )
}

function One({ b, i, anchors, headingOffset }: { b: Block; i: number; anchors: boolean; headingOffset: number }) {
  const id = anchors ? `b${i}` : undefined
  if ('items' in b) {
    const items = b.items.map((it, j) => <li key={j}><Inlines nodes={it} /></li>)
    return b.type === 'ul' ? <ul id={id}>{items}</ul> : <ol id={id}>{items}</ol>
  }
  if (b.type === 'h2' || b.type === 'h3') return createElement(`h${Math.min(6, (b.type === 'h2' ? 2 : 3) + headingOffset)}`, { id }, <Inlines nodes={b.c} />)
  if (b.type === 'quote') return <blockquote id={id}><p><Inlines nodes={b.c} /></p></blockquote>
  return <p id={id}><Inlines nodes={b.c} /></p>
}

/** `after(i)` may add something under block i (reviewer comments); it is ordinary page content, never part of the article. */
export default function ArticleBlocks({ blocks, headingOffset = 0, anchors = false, after }: { blocks: Block[]; headingOffset?: number; anchors?: boolean; after?: (index: number) => ReactNode }) {
  return (
    <div className="article-prose">
      {blocks.map((b, i) => (
        <Fragment key={i}>
          <One b={b} i={i} anchors={anchors} headingOffset={headingOffset} />
          {after ? after(i) : null}
        </Fragment>
      ))}
    </div>
  )
}
