/**
 * Renders a block tree (markup-v1) with plain elements. No HTML is ever set from the text, so a tree that passed `validateBlocks` cannot
 * add markup. The same file is offered to the public site to copy. `headingOffset` lets a page that already has an h1 and h2s push the
 * article's headings down.
 */
import { createElement } from 'react'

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

export default function ArticleBlocks({ blocks, headingOffset = 0, anchors = false }: { blocks: Block[]; headingOffset?: number; anchors?: boolean }) {
  return (
    <div className="article-prose">
      {blocks.map((b, i) => {
        const id = anchors ? `b${i}` : undefined
        if ('items' in b) {
          const items = b.items.map((it, j) => <li key={j}><Inlines nodes={it} /></li>)
          return b.type === 'ul' ? <ul key={i} id={id}>{items}</ul> : <ol key={i} id={id}>{items}</ol>
        }
        if (b.type === 'h2' || b.type === 'h3') return createElement(`h${Math.min(6, (b.type === 'h2' ? 2 : 3) + headingOffset)}`, { key: i, id }, <Inlines nodes={b.c} />)
        if (b.type === 'quote') return <blockquote key={i} id={id}><p><Inlines nodes={b.c} /></p></blockquote>
        return <p key={i} id={id}><Inlines nodes={b.c} /></p>
      })}
    </div>
  )
}
