# FP-28 Rich article editor and review tools

Date 2026-11-30. FP agent. Owner: the article editor should not be a simple box; make it robust and feature rich. The final round (around 15 to 17 December) judges every feature.

## Objective
Replace the plain text box with a writing tool a faculty member would actually use, and give reviewers better tools than one note. Keep it safe: the public site must never receive markup it could be harmed by.

## Slice a: the editor
- **Format.** A small Markdown subset, called markup-v1: paragraphs; headings (`##`, `###`); bold (`**x**`); italic (`*x*` or `_x_`); links (`[text](https://...)`, http and https only); bullet and numbered lists; block quotes (`>`). No raw HTML, no images, no tables, no code (Sample scope; named below). Anything else is plain text. Old plain-text articles are valid markup, so nothing is migrated.
- **Parser and blocks.** One pure function turns the text into a typed block tree. The tree, not the text, is what the public site renders, so it never parses markup and cannot be handed HTML. An allow-list validator (`validateBlocks`) is shared with the receiver.
- **Editor.** Toolbar and shortcuts (bold, italic, heading, list, quote, link), live preview rendered by the same safe renderer the public site can copy, autosave with the revision check ("Saved 12:03"), a warning before leaving with unsaved changes, word and character counts, reading time, an outline of headings, and a "ready to send" checklist.
- **Topic.** One topic per article from a fixed list (Sample list for the owner to edit), stored on the article and sent with it.
- **Message.** `article` messages gain `blocks`, `topic` and `readingMinutes` (additive). `body` stays as the markup source.

## Slice b: review tools
- **Version history.** Each submission is kept as a version (`article_version`, append-only). The author and the reviewer can read earlier versions.
- **What changed.** When a published article is edited and sent again, the reviewer sees a word-level comparison with the public copy and with the previous version.
- **Comments on paragraphs.** When asking for changes the reviewer can attach up to 10 short comments to specific blocks; the author sees each beside its block and the overall note.

## Slice b: how it will be built (written 2026-11-30, before the code)
- **Diff** (`articles/diff.ts`, pure): block-level comparison (longest common run of blocks), then a word-level comparison inside a block that was edited. Plain-text only, never markup. Size caps (400 blocks, 3,000 words per edited block); past a cap the block shows as removed and added, so a hostile article cannot make the server spend long. Shown with `ins`/`del` and hidden words "added:" / "removed:", so colour is not the only signal.
- **Reviewer** reads "What changed" on the review page: against the public copy (if there is one) or against the previous version sent (if there is one); a link switches between them. Title, summary and topic changes are listed above the text.
- **Comments.** A decision to ask for changes may carry up to 10 comments, each `{block, text}` (text 1 to 300 characters). The store checks inside the decision transaction that every `block` exists in the revision being decided. Comments are stored in `article_review.comments` (append-only with the row). Approving carries no comments (refused if sent).
- **Author** sees the note, then "Comments on the version you sent": that version's blocks with each comment under its block. A "Version history" page lists the versions sent, the reviews (decision, date, comment count) and a comparison of any version against the one before, and of the current draft against the last one sent. Only the author reads it; anything else is 'unavailable'.
- **Not built:** restoring an old version into the editor (the author can copy text), comments on a draft before it is sent, replies to comments.

## Not built (named)
Images and a cover picture (media is the CMS lane; needs an agreement with the lead on uploads, rights and alt text), tables, code blocks, co-authors, scheduling, categories beyond one topic, comments between several reviewers, real-time collaboration, spell checking beyond the browser's own.

## Paths touched
Portal lane only: `identity/sql/0023_article_topic_versions.*`, `identity/migrate.ts`, `portal/articles/**`, `portal/bridge/articleContract.ts`, `portal/copy.ts`, `app/(portal)/portal/articles/**`, tests, docs. **Not touched:** CMS schema, public routes. The lead's spec grows by the new message fields and a block renderer (the portal's `ArticleBlocks.tsx` is offered to copy).

## Risks
- A hand-written Markdown parser is a security surface: hostile input tests are part of the work (unclosed markers, nested markers, `javascript:` links, very long lines, very deep nesting, 20,000 characters of `*`).
- Autosave could overwrite a newer version from another window: it uses the same revision check as a manual save.
- The editor is a textarea with a toolbar, not a rich-text widget: simple and safe, less magical. The live preview carries the feel.

## Tests
Unit: parser on valid and hostile input, validator round trip and refusals, counts, reading time, toolbar edit helpers, diff. Integration: versions are append-only, topic constraint, comments anchored to existing blocks only, migration up, down, up. Browser: formatting through the toolbar, preview, autosave then reload, leaving with unsaved changes, checklist turns ready, reviewer comments on paragraphs shown to the author, the change view on a re-edit; phone width.

## Gate
Tests pass on fresh databases; tsc and eslint clean; browser run passes; the lead's spec is updated.
