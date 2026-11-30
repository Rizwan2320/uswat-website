# P3 slice 3az: end-to-end journeys across server, frontend and the database

**Branch:** `p3/e2e-journeys-3az` (from `main` after #209 and #212). **Lane:** `apps/web/tests/e2e/journeys/**`, the CI workflow `admin-e2e.yml`, docs. **Not touched:** application code. If a journey finds a bug, the bug is reported (and fixed in its own slice), not hidden by weakening the test. No new dependency.

## Objective
The owner asked for a complete end-to-end test of the server, the frontend and what passes between them. Today the browser suite proves the admin screens and roles (editor-flows, role-workflow, role-views, topbar, urdu-admin) and the integration suite proves the server rules, but nothing checks the whole chain: a person writes in the admin, the server stores and governs it, the public site shows it, and it goes away again when it should. `frontend.e2e.spec.ts` is a leftover of the Payload template (it expects "Payload Website Template") and is not in CI.

## What exists (kept as is)
Unit (1442), integration (server rules against Postgres), admin browser specs (29 in CI), legacy redirects (MIG-02), alumni, profile pages, kit, team, visual baselines.

## What this adds (four specs in `tests/e2e/journeys/`)
1. **content-lifecycle:** editor writes a notice in the admin, sends it for review, the head approves, verifies and publishes. At every step the public site is asked: not visible as a draft or in review; visible on the page, the list, the RSS feed, the content sitemap and the search once published (the cache refresh must reach the public site within 30 s, not the 5-minute default); gone from all five after it is unpublished and after it is deleted. Then the same page in Urdu on a phone width.
2. **public-site:** every public route (the sitemaps plus a fixed list) answers 200, has a title and one main heading, no console error, no failed same-origin request, no sideways scroll at 1440 and 390 px, and switches to right-to-left in Urdu; internal links on the home page resolve; an unknown address is a real 404.
3. **api-contract:** from outside the browser, as anonymous and as each role: only published records are readable, writes are refused without a session, one office cannot read or write another's, an editor cannot publish, the auditor cannot write; the same through GraphQL; health and readiness; malformed input never gives a 5xx; a search term is not reflected as markup.
4. **security-and-session:** security headers on the public site, the admin and the API; the session cookie is HttpOnly and SameSite; a wrong password five times locks a throwaway account; the portal pages are behind sign-in.

## Method
- Runs against a production build, a fresh database and the existing setup script (`tests/e2e/support/setup.ts`), like the admin-e2e job. Specs add the people they need by the same helpers; throwaway records use unique names and are deleted at the end.
- The old template spec is removed (three in, two out: the new specs replace it, and the redundant `admin.e2e` home check is not touched).
- Predictions are written in `docs/predictions.md` before the first run.

## Risks
1. A journey fails because of a real bug: report it as a finding, keep the test, mark the item in STATUS.
2. Flakiness from cache timing: waits are polls with a 30 s ceiling, never fixed sleeps.
3. The crawl needs content: the fresh database holds only the fixtures, so list pages are empty-state pages; a populated-site crawl is a separate run on the demo database (not run here).
4. Nothing touches the live site, Odoo, DNS or real data: everything is local and throwaway.

## Gate
The four specs pass on a fresh database and a production build, three times in a row (flakiness check); typecheck and lint clean; wired into `admin-e2e.yml`; findings listed.
