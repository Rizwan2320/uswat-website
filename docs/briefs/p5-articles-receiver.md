# Brief: Articles, PR 1 of 3 (receiver and collection)

Agent 4 (P4 and P5), 2026-12-06. Assignment: `docs/briefs/p4p5-articles.md`. Spec: `docs/handoff/articles-lead-spec.md`.

## Objective
An approved faculty article, sent signed from the portal, is stored on the site: `POST /api/portal/publish` understands `kind: "article"`, and an `articles` collection holds it. Nothing public is drawn yet (PR 2 and 3). Today the route refuses every article message and there is no collection.

## Paths touched
- New: `src/collections/Articles.ts`, `src/modules/articleReceiver/applyArticle.ts`, one migration, `docs/adr/0039-articles-collection.md`, tests.
- Changed: `src/payload.config.ts` (register), `src/migrations/index.ts`, `src/app/(site)/api/portal/publish/route.ts` (mine for this task), `src/payload-types.ts` (generated), `tests/int/access.matrix.int.spec.ts` (a row for the new collection).
- Read only: `src/modules/portal/**` (FP lane), including `bridge/articleContract.ts` and `articles/types.ts`, imported, never edited.
- Not touched: Neon, tokens, other routes, the profile path of the route (it runs unchanged for every non-article body).

## Decisions made here
1. The collection is **not** a governed record. Governed records start as drafts and walk a review ladder; an article arrives already approved by a reviewer in the portal, and the governance origin list has no `faculty` value (adding one alters an enum on every governed table). So: `articles` is written only by the receiver (Local API, system), nobody can create, change or delete it through the REST API or the admin, staff can read all, the public reads only `status = published`. The audit plugin still logs every write (it covers every collection). Why and what was refused: ADR-0039.
2. Department is not stored as a relationship: it comes from the author's People record at read time (lead's decision 2). The message's `department` text is kept only as a fallback label.
3. The author must have a **published** People record with the message's `subject`; otherwise `no-record` and the route answers the empty 404, nothing is written. (The profile path accepts an unpublished record; a byline linking to a page that answers 404 is worse than a refusal.)
4. The receiver lives in `src/modules/articleReceiver/`, not `src/site/`: `tests/unit/siteLane.unit.spec.ts` keeps the public site lane free of Payload writes (found by the first full unit run).
5. Upsert key is `portalId`. A slug already held by another `portalId` is refused. `unpublish` sets `status = unpublished` and never deletes; unpublishing an article the site never received answers ok with `changed: false`.

## Risks
- The `previews` database fails every preview build on `20261203_194100_accounts_pages` (found: the previews branch recorded this migration under its old name `20261203_021155_accounts_pages`; the repo renamed the file). Until the lead fixes that row or resets previews, my branch's Vercel preview will fail too, whatever my migration does. CI and my own fresh-database run do not depend on it.
- Migration order with the lead's PR #272: mine gets a later timestamp; on a conflict in `migrations/index.ts` keep both.
- The article text is data. `blocks` is already validated by `parseArticleMessage`; the site never trusts `body`.

## Tests
Unit: route refusals (no secret, bad signature, old timestamp, unknown key, oversize). Integration (fresh migrated database, real Payload): publish, unpublish, the same message twice (no change), unknown subject, unpublished People record, slug held by another article, re-publish after unpublish, audit entry written, REST create refused for every role. Mutation check: remove the subject check and the unknown-subject test must fail.

## Gate
Typecheck, lint, `db:migrate` on a fresh database, the access matrix, unit and integration suites, CI green. Only the lead merges.
