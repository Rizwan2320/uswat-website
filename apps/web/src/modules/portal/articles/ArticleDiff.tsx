/**
 * Shows a comparison made by `diff.ts`. Plain text in plain elements: nothing from an article is ever set as HTML. Colour is not the only
 * signal: added text is underlined and preceded by a hidden "added:", removed text is struck through and preceded by "removed:".
 */
import { COPY } from '../copy'
import type { BlockChange, FieldChange, Seg } from './diff'

const C = COPY.articleReview.changes

function Segs({ segs }: { segs: Seg[] }) {
  return (
    <>
      {segs.map((s, i) =>
        s.k === 'same' ? (
          <span key={i}>{s.t}</span>
        ) : s.k === 'add' ? (
          <ins key={i} className="diff-add"><span className="portal-sr-only">{C.added} </span>{s.t}</ins>
        ) : (
          <del key={i} className="diff-del"><span className="portal-sr-only">{C.removed} </span>{s.t}</del>
        ),
      )}
    </>
  )
}

export default function ArticleDiff({ fields, blocks, topicLabel, rtl }: { fields: FieldChange[]; blocks: BlockChange[]; topicLabel: (t: string) => string; rtl: boolean }) {
  const dir = rtl ? ({ lang: 'ur', dir: 'rtl' } as const) : {}
  return (
    <div className="portal-diff" data-testid="diff">
      {fields.length > 0 ? (
        <dl className="portal-fixed portal-diff-fields" data-testid="diff-fields">
          {fields.map((f) => (
            <div key={f.field} data-testid={`diff-field-${f.field}`}>
              <dt>{C.fieldNames[f.field]}</dt>
              <dd {...dir}>
                <span className="diff-label">{C.before}</span> <del className="diff-del"><span className="portal-sr-only">{C.removed} </span>{f.field === 'topic' ? (f.before ? topicLabel(f.before) : C.empty) : f.before || C.empty}</del>
                <br />
                <span className="diff-label">{C.after}</span> <ins className="diff-add"><span className="portal-sr-only">{C.added} </span>{f.field === 'topic' ? (f.after ? topicLabel(f.after) : C.empty) : f.after || C.empty}</ins>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="portal-diff-blocks" {...dir}>
        {blocks.map((b, i) =>
          b.k === 'same' ? (
            <p key={i} className="diff-same" data-kind="same">{b.text}</p>
          ) : b.k === 'mod' ? (
            <p key={i} className="diff-mod" data-kind="mod"><Segs segs={b.segs} /></p>
          ) : b.k === 'add' ? (
            <p key={i} className="diff-block-add" data-kind="add"><ins className="diff-add"><span className="portal-sr-only">{C.blockAdded}, {C.added} </span>{b.text}</ins></p>
          ) : (
            <p key={i} className="diff-block-del" data-kind="del"><del className="diff-del"><span className="portal-sr-only">{C.blockRemoved}, {C.removed} </span>{b.text}</del></p>
          ),
        )}
      </div>
    </div>
  )
}
