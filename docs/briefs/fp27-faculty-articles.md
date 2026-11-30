# FP-27 Faculty articles: write, review, publish

Date 2026-11-29. FP agent. Owner idea: each faculty member writes articles on various topics for the University of Swat. Owner: the final round is around 15 to 17 December, so this can start.

## Objective
A faculty member writes an article in the portal, sends it for review, a department reviewer approves it or sends it back with a note, and an approved article is sent to the public site. The public side (an Articles collection and pages) belongs to the lead; this phase builds the portal side and hands the lead a precise spec.

## Design
- **Who may write.** An active account with a department and a link to a public People page (`recordRef`), so the byline links to a real page. Anyone else sees why they cannot.
- **Article.** Title (1 to 200), summary (1 to 400), body (plain text paragraphs, 200 to 20,000 characters; no HTML, links stay plain text), language English or Urdu, up to 5 keywords. The department is the author's, copied at approval.
- **States.** Draft, submitted (with the revision number), published, unpublished. Saving a draft never touches what is public. Sending for review locks the text until it is decided or withdrawn. Returned with a note comes back as an editable draft.
- **Review.** Department reviewers (the same role as profile review; heads have it) see submitted articles from their department, never their own. Where the department has no active reviewer, the Registrar's office may decide, marked as fallback (same pattern the owner approved for new accounts). Decision needs a fresh passkey, the revision seen, and a note when asking for changes. Append-only `article_review`.
- **Change after approval.** The published version stays public while a new revision is reviewed; its approval replaces the published copy.
- **Author controls.** Withdraw a submission, delete a draft that was never published, and unpublish a published article at once (safe direction, no review).
- **Public site.** On approval or unpublish the portal queues one message to the site (`kind: article`, signed, same bridge and secret as people pages). The site must parse it through the shared contract and write the Articles collection. Until the site is connected the portal says "Approved. It appears on the public site once the site is connected." and retries.
- **Notices.** Digest lines for the author (approved, returned) and the reviewer (waiting), as for profiles.

## Not built (named)
Comments, images, scheduling, categories, co-authors, rich text, translation between languages, plagiarism or AI-text checks (a university policy decision, not a portal feature), a university-wide editor above the department.

## Paths touched
Portal lane only: `identity/sql/0022_articles.*`, `identity/migrate.ts`, `portal/articles/**` (new), `portal/bridge/contract.ts` (article message), `portal/notifications/kinds.ts`, `portal/copy.ts`, `app/(portal)/portal/articles/**`, home and header links, tests, docs. **Not touched:** the CMS schema, collections, public routes, Vercel settings. The lead builds those from `docs/handoff/articles-lead-spec.md`.

## Risks
- Article publishing is public writing under the university's name; the approver rule is the owner's decision (default above; ADR-0032).
- Nothing on the public site yet: the portal side is tested against a stand-in receiver, not the real site.
- Plain-text body is deliberately plain; the owner may want formatting later.
- Migration 0022 changes the notification kind list: a check constraint is replaced.

## Tests
Unit: field rules (lengths, control characters, bidi marks, unknown keys, keyword limits), slug builder, message builder and parser. Integration (PostgreSQL): authoring gates, draft/submit/withdraw/return/approve/unpublish transitions, revision conflicts, reviewer scope (same department, not own, fallback only without an active reviewer), append-only log, published copy replaced on re-approval, outbox rows. Browser: author writes and submits, reviewer returns with a note, author edits and resubmits, reviewer approves, author sees it published, unpublishes; stand-in receiver gets signed messages.

## Gate
Tests pass on fresh databases; tsc and eslint clean; browser run passes; the lead has the spec; STATUS says what is and is not on the public site.
