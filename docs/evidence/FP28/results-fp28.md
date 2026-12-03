# FP-28 results: rich article editor and review tools (portal side)

Run 2026-11-30 and 2026-12-01 on a local server and scratch databases (Sample people, example.invalid). The live portal, the live databases, the public site and real email were not touched. The public site was replaced by a local stand-in that checks the signature on its own.

| Check | Result |
| --- | --- |
| Unit tests, portal folder (new: `articleMarkup` 26, `articleMarkupEdit` 15, `articleDiff` 23, `articles` now 30) | 310 of 310 |
| Integration tests on a fresh PostgreSQL database (new: 5 for topic, versions and the frozen tree; 10 for comments, history and the comparison; migration 0023 down, up, up) | 300 of 300 |
| Browser walk, editor (`scripts/walk.mjs`, `results/fp28-walk.json`): toolbar, shortcuts, link safety, preview, raw HTML stays text, autosave, reload, unsaved-changes prompt, two windows, signed block tree at the stand-in site, Urdu, phone width | 23 of 23 (two runs in a row at the end) |
| Browser walk, review tools (`scripts/walk-review.mjs`, `results/fp28-review-walk.json`): comments on paragraphs, limit of ten, comparison with the public copy and the previous version, history, another author refused, phone width | 23 of 23 (six runs in a row after the fix below; 8 of 10 before it) |
| FP-27 browser walk, adapted to the new editor | 37 of 37 |
| Production build | passes (exit 0); `/portal/articles/[id]/history` is listed with the other article routes |
| tsc, eslint | tsc clean; eslint 0 errors, 1 warning in `SecurityPanel.tsx` (not touched by this work) |

## What was built
- **Editor.** A safe Markdown subset (ADR-0033): paragraphs, two heading levels, bold, italic, http and https links, bullet and numbered lists, quotes. Toolbar and Ctrl/Cmd+B, I, K; write and preview tabs; word count and reading time; outline; "Ready to send?" checklist that keeps the send button off until title, summary, topic and enough text are there; autosave with a stop when another window saved first; a prompt before leaving unsaved changes; one topic per article. Raw HTML, images, tables and code are shown as typed text and never run.
- **What goes to the public site.** The approved text as a checked block tree with the topic and reading time, frozen at approval. The site renders blocks with plain elements and never parses the markup.
- **Review tools.** The reviewer sees "What changed" (word by word, against the public copy or the version sent before) and can put up to ten comments on specific paragraphs. The author sees each comment under its paragraph, and a version history (every version sent, every decision, a comparison of any version with the one before and of the current draft with the last one sent).

## Found and fixed during this work
- The save indicator's attribute said "saved" while typed text was still unsaved (browser run).
- A long unbroken heading in the editor outline made the page scroll sideways at 390 px.
- On load the editor treated unchanged text as a change in development mode, so the page said "Changes not saved yet" straight away and autosaved a copy with nothing new. It now compares with the last saved text.
- "Remove comment" wrapped letter by letter next to a long comment (screenshot review).
- Intermittent browser failures (2 of about 10 runs): the walk typed into the editor before the page had finished loading, and the text landed at the start of the old text instead of replacing it. The comparison was not at fault (a 300-pair random test shows it keeps both texts whole). The form now marks itself ready (`data-ready`) and the walks wait for it. After that, 6 of 6 and 2 of 2 clean runs. A person cannot type that fast after a page opens, but a slow phone could, and the editor does not yet block typing until it is ready; I did not build that.

## Open and honest
- The earlier hydration warning (FP-27) matched Playwright hiding the text cursor in screenshots taken before the page finished loading; it did not return once screenshots kept the real cursor (four runs). I did not test the app without screenshots, so this is likely, not proven.
- Passkey freshness (10 minutes) was refreshed in the scratch database during the walks; the rule itself is covered by unit and integration tests.
- Nothing is on the public site: the lead builds the Articles collection and pages from `docs/handoff/articles-lead-spec.md` (updated for `blocks`, `topic`, `readingMinutes`). Migrations 0019 to 0023 are applied to scratch databases only.
- The build prints failed-query lines from the public site's own CMS reads because this machine has no CMS database; the build still passes. Lead lane, not touched.

## Not built (named)
Images and cover pictures (CMS lane, needs the lead's agreement), tables, code blocks, co-authors, scheduled publishing, several reviewers' comments on one decision, replies to comments, restoring an old version into the editor, comments before a draft is sent, real-time collaboration.

## Not run
A real phone, a screen reader, Safari, Firefox; the live portal; the real public site; an Urdu comparison view in the browser (the Urdu preview and direction were checked; the comparison's right-to-left attributes are set but I did not look at them).
