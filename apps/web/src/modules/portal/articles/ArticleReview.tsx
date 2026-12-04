'use client'
/**
 * The article as the reviewer reads it, with a "Comment" button under each part, and the decision form. Comments live here until the
 * reviewer asks for changes; approving sends none. The server checks everything again (count, length, that the part exists).
 */
import { useId, useState } from 'react'

import { COPY } from '../copy'
import ArticleBlocks from './ArticleBlocks'
import ArticleDecisionForm from './ArticleDecisionForm'
import type { Block } from './markup'
import { COMMENT_LIMITS, type ReviewComment } from './types'

const C = COPY.articleReview
const CC = C.comments

function CommentSlot({ index, block, comments, used, onAdd, onRemove }: { index: number; block: Block; comments: ReviewComment[]; used: number; onAdd: (c: ReviewComment) => void; onRemove: (c: ReviewComment) => void }) {
  const uid = useId()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const mine = comments.filter((c) => c.block === index)
  const name = C.blockNames[block.type] ?? C.blockNames.p!
  const full = used >= COMMENT_LIMITS.count

  function save() {
    const t = text.replace(/\r\n?/g, '\n').trim()
    if (t === '') return setError(CC.errors.required!)
    if ([...t].length > COMMENT_LIMITS.text) return setError(CC.errors.long!)
    if (/[\u0000-\u0009\u000B-\u001F\u007F-\u009F‪-‮⁦-⁩]/.test(t)) return setError(CC.errors.control!)
    onAdd({ block: index, text: t })
    setText('')
    setError(null)
    setOpen(false)
  }

  return (
    <div className="review-comments" data-testid={`slot-${index}`}>
      {mine.map((c, i) => (
        <div key={i} className="review-comment" data-testid={`comment-${index}-${i}`}>
          <span className="review-comment-text" dir="auto">{c.text}</span>
          <button type="button" className="portal-linkbtn" onClick={() => onRemove(c)} data-testid={`comment-remove-${index}-${i}`}>{CC.remove}</button>
        </div>
      ))}
      {open ? (
        <div className="portal-field review-comment-form">
          <label htmlFor={`${uid}-t`}>{CC.label}</label>
          <textarea id={`${uid}-t`} dir="auto" rows={3} maxLength={COMMENT_LIMITS.text} value={text} onChange={(e) => setText(e.target.value)} aria-describedby={`${uid}-h${error ? ` ${uid}-e` : ''}`} aria-invalid={error ? true : undefined} data-testid={`comment-text-${index}`} />
          <span id={`${uid}-h`} className="hint">{CC.textHint}</span>
          {error ? <span id={`${uid}-e`} className="field-error" data-testid={`comment-error-${index}`}>{error}</span> : null}
          <div className="portal-actions">
            <button type="button" className="portal-btn secondary" onClick={save} data-testid={`comment-save-${index}`}>{CC.save}</button>
            <button type="button" className="portal-btn secondary" onClick={() => { setOpen(false); setError(null); setText('') }}>{CC.cancel}</button>
          </div>
        </div>
      ) : (
        <button type="button" className="portal-linkbtn review-comment-add" disabled={full} onClick={() => setOpen(true)} aria-label={CC.addAria(name, index + 1)} data-testid={`comment-add-${index}`}>{CC.add}</button>
      )}
    </div>
  )
}

export default function ArticleReview({ articleId, rev, fresh, blocks, rtl }: { articleId: string; rev: number; fresh: boolean; blocks: Block[]; rtl: boolean }) {
  const [comments, setComments] = useState<ReviewComment[]>([])
  const text = { lang: rtl ? 'ur' : undefined, dir: rtl ? ('rtl' as const) : undefined }
  return (
    <>
      <section aria-labelledby="article-title">
        <h2 id="article-title">{COPY.articles.labels.body}</h2>
        <p className="hint" data-testid="comments-hint">{CC.hint}</p>
        <p className="hint" role="status" data-testid="comments-counter">{comments.length >= COMMENT_LIMITS.count ? CC.full : CC.counter(comments.length, COMMENT_LIMITS.count)}</p>
        <div {...text} className="portal-article-body" data-testid="article-body">
          <ArticleBlocks
            blocks={blocks}
            headingOffset={1}
            after={(i) => (
              <CommentSlot
                index={i}
                block={blocks[i]!}
                comments={comments}
                used={comments.length}
                onAdd={(c) => setComments((all) => (all.length >= COMMENT_LIMITS.count ? all : [...all, c]))}
                onRemove={(c) => setComments((all) => all.filter((x) => x !== c))}
              />
            )}
          />
        </div>
      </section>
      <ArticleDecisionForm articleId={articleId} rev={rev} fresh={fresh} comments={comments} />
    </>
  )
}
