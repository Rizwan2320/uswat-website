# P3 slice 3az: end-to-end journeys across server, frontend and the database

**Branch:** `p3/e2e-journeys-3az` (from `main` after #209 and #212). **Lane:** `apps/web/tests/e2e/journeys/**`, the CI workflow `admin-e2e.yml`, docs. **Application code:** none for the tests themselves. The journeys found four defects (below); each fix is its own small commit, kept apart so the lead can take the tests without the fixes or the reverse. A bug is never hidden by weakening a test. No new dependency.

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

## Findings (2026-12-01)
| # | Found by | What | Fix |
| --- | --- | --- | --- |
| F-1 | api-contract | A NUL character (`%00`) in an address, a search term or an API query answered 500 on nearly every page and on the REST API (Postgres refuses it). | `src/proxy.ts` answers 400 (commit `fix(site): a NUL character...`). |
| F-1b | api-contract | A broken percent-escape in a path (`/about/%`) answered 500 on every page. | Same guard in `src/proxy.ts`. |
| F-1c | api-contract | A NUL inside a login request body still answers 500. **Not fixed**; the test is marked as an expected failure (`test.fail`) so it turns red when it is fixed and the marker should go. Low severity. | Open. |
| F-2 | content-lifecycle | News, notices, events, jobs and tenders pages answered 500 (DYNAMIC_SERVER_USAGE) for every address that was not prebuilt: unknown addresses (should be 404) and every item published after the last deploy. | `src/site/articles/routes.tsx` reads request headers only in draft mode. |
| F-3 | content-lifecycle | After publish, an item page opened earlier as a draft kept answering 404 for up to 5 minutes (page cache). | `revalidatePath` for the item page, in `src/plugins/revalidateOnChange.ts`. |
| F-4 | content-lifecycle, public-site | An unpublished or deleted item stayed linked from the home page for up to 5 minutes. | Same hook refreshes `/` and the section list page. |

| F-5 | role-workflow (added to CI as a trial) | In the 'whole path' test the approver archives a page straight after publishing it and reloads; the status box then said Published for the whole 60 s wait, although the server ended Archived. **A test mistake, not a product bug:** the box says "Archived." the instant Archive is pressed (the screen shows the new stage while the save runs), the test waited for that text and reloaded while the save was still on its way, so the reloaded page was drawn from the old state. It showed only on a slow server (failed in 6 of 7 CI runs on 4 branches including main's code; passed locally). Found by logging the page's requests and dumping the server's versions on failure: the archive save was answered 186 ms after the reload, and the server held Archived with a correct version history. | Slice 3ba: the test waits for the save to be answered and for the box's own sentence "It is off the website and kept on record" (only a finished save writes it); the Restore step waits for its save the same way. Spec listed in CI. |

F-2 needs a second look by the owner of the public articles code: `people` and `organisation` routes read headers the same way (`await headers()`) and did answer 404 for unknown addresses on the same build, so they are not affected today, but they share the pattern.

## Result
Four specs, 51 checks, three consecutive full runs green (about 51 s each), public refresh after publish about 0.8 s. Also: `role-workflow.e2e.spec.ts` (7 checks) was written but never listed in the CI command. Listing it showed a test mistake that only a slow machine exposed (F-5); fixed, and it is now listed. The Payload-template leftover `frontend.e2e.spec.ts` is removed (it expected the title "Payload Website Template").

## Watch item
In one local run in CI order, the public-site desktop test failed once and passed on retry: a fixture page listed in the sitemap (`/e2e-page-...`) answered 404 the first time. Earlier specs publish and unpublish pages, so this may be the same stale-cache pattern as F-3 for the `pages` collection (the F-3 fix only covers news, notices, events, jobs and tenders). Not confirmed; CI did not show it in any of five runs.
