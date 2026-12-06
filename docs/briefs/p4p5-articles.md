# Brief: agent 4 (P4 and P5), the Articles section of the public site

Date: 2026-12-06. Written by the lead (main agent) on the owner's instruction: "check the article handoff from the portal agent and assign that task to the phase 4 and 5 agent". Spec to implement: `docs/handoff/articles-lead-spec.md` (from the FP agent; read all of it, especially the 2026-12-06 update and sections 1 to 3). Also read `docs/briefs/p4p5-agent4.md` (your standing brief: lanes, rules, PR checklist) and `docs/briefs/fp27-faculty-articles.md` (the portal side).

## Objective
An approved faculty article, sent from the portal, shows up on the public site: one list of all published articles at `/articles`, one page per article at `/articles/[slug]`, and each person's and department's page can list their own. Today a head's approved article cannot arrive at all: `POST /api/portal/publish` only understands profile messages and there is no `articles` collection.

## What the lead is deciding now (so you do not have to ask)
1. **Lane exception, for this task only.** The collection and its migration are normally the P3 agent's area (`src/collections/**`, `src/migrations/**`). The owner has put the whole of Articles with you, and no other agent is running, so you may add the `articles` collection, its access rules and its migration yourself. Nobody else edits schema, tokens or routes while you do. The receiver route (`src/app/(site)/api/portal/publish/route.ts`) is yours for this task too; the portal's own files (`src/modules/portal/**`, `articleContract.ts`) stay with the FP agent: ask in a PR comment if the contract must change.
2. **Department comes from the author's People record** (a relationship), as the FP agent recommends. Ignore the message's `department` text except as a fallback label. If you would rather receive a slug, say so in a PR comment and the FP agent will add `departmentKey` to `articleContract.ts`.
3. **Menu.** The main menu is editable in Admin now (Home page > Menu), so do not hard-code an item. Build the pages reachable by address, include them in search and the sitemap, and tell the owner in the PR which menu item to add (News and Events or Research). Owner decision 2026-11-12 stands: the menu changes only when the owner says so for that section.
4. **Migrations.** My PR #272 (two home-colour migrations) is open and will reach `main` first or soon; branch from the current `main`, give your migration a later timestamp, and rebase if `src/migrations/index.ts` conflicts (keep both).
5. **Preview builds fail** on `20261203_194100_accounts_pages` ("column already exists"; production builds from `main` are fine). Look at it before you add a migration, and report what you find. Do not touch Neon production data; do not run a migration against it by hand.

## Work, in order (small PRs, branch `p5/articles-<topic>`)
0. Brief at the top of the first PR (objective, paths, risks, tests, gate); predictions in `docs/predictions.md` before you run anything.
1. **Receiver and collection.** `articles` collection (fields in the spec, section 1), migration, `applyArticleMessage(payload, msg)`, and the route change: after the signature check, `isArticleBody(raw)` then `parseArticleMessage` then `applyArticleMessage`; any other body takes the existing profile path unchanged; the same empty 404 on any failure. Upsert by `portalId`; `unpublish` sets `status = unpublished`, never deletes; refuse (`no-record`) when no People record has the `subject`; writes go through the Local API with `context: { portalApproved: true }` so governance hooks and the audit log apply; revalidate `/articles`, the article and the author's page. Tests with signed messages: publish, unpublish, twice-the-same message, unknown subject, unknown key, bad signature.
2. **Public pages (T5/T6 style).** `/articles` (newest first, paginated, filter by department and by topic kept in the address, empty state "No articles yet"), `/articles/[slug]` rendering `blocks` with `ArticleBlocks.tsx` and the `.article-prose` rules copied as the spec says. Never render `body`, never use `dangerouslySetInnerHTML` for articles. Urdu articles: `dir="rtl"` and the Urdu font. An `unpublished` slug answers 404. Label Sample while the data is Sample.
3. **Where they show up.** The author's `/people/[slug]` and the department page list their own articles with a link to `/articles` filtered to them; sitemap entries; the site search. For search, follow my search work (ADR-0037): add `articles` to the search plugin's collections and to `recordText` in `src/search/bodyText.ts` (summary and plain text of the blocks), with a reindex step in the PR notes.
4. **Urdu.** Fixed words go through `T` with the Urdu dictionary in `src/site/content/i18n.ts` (first drafts, flagged for a native reader; `tests/unit/urduPlaceholders.unit.spec.ts` checks placeholders). Article text itself stays as written.
5. **Evidence.** Route inventory, the live check list below with "not run" where you could not run it, and the unit and integration results.

## Gate
Typecheck, lint, `db:migrate` on a fresh database, unit and integration suites, CI (check, browser, axe, public-a11y, admin-e2e) green; `/articles` and an article page pass axe; no hex colour outside `tokens.css`; logical CSS only. Only the lead merges. Anything blocking: `[BLOCKED]` in STATUS with what you need and from whom.

## Live check (after the lead merges; needs the owner's `mranwar` test account)
1. In the portal, My records > Articles > open the approved article > **Send again**: the row becomes **On the website** with an address.
2. `/articles` lists it; its address shows the whole article, the byline linking to `/people/mranwar`.
3. Take it down in the portal: gone from `/articles`, its address answers not found.
4. An article message for a person with no People page is refused and nothing is created.
The sandbox cannot reach the live site, so say "not run" for anything you could not run.
