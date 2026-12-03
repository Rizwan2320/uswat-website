# FP-29 results: judge demo kit (2026-12-02)

All local, all Sample. Nothing touched the live portal, the live database or the public site.

## Seed (`apps/web/scripts/portal-judge-seed.ts`)
- Fresh scratch database `fp29`, migrations up, seed run twice. First run: 5 accounts, 4 articles created. Second run: 0 created, 5 kept.
- Guards: a non-local database is refused without `IDENTITY_ALLOW_REMOTE`, and then also without `PORTAL_JUDGE_CONFIRM` equal to the database name; a password under 12 characters is refused. The password is read from the environment only.

## Pre-demo check (`apps/web/scripts/portal-predemo.ts`, `portal/demo/predemo.ts`, route `/portal-api/health`)
- 12 unit tests pass (decision rules, GET only, origin rules, the health route including that it leaks no error text).
- Production build (`next build`, then `next start`) with a freshly migrated scratch CMS database: **READY**, nine checks pass, database answers in 4 to 6 ms.
- Failure cases, each with the exit code read on its own: server stopped, database down (health 503), portal off (health 404) all print NOT READY and exit 1; a bad address (path, query, plain http) exits 2.
- Not run against the live portal: the health route does not exist there until this branch is deployed. Not measured: a cold Neon database (the local one has no cold start), so "wakes the database" is by design, not by measurement.
- Found on the way: the first design used the session endpoint, which answers 401 to an unsigned request and never touches the database. And a first set of failure runs printed READY three times because the old server was still running (`pkill -f "next start"` does not stop `next-server`).

## Rehearsal (`scripts/rehearsal.mjs`, results in `results/rehearsal.json`, screenshots in `shots/`)
- 23 of 23 checks on a production build, five virtual passkeys, stand-in public site that checks the signature itself. No console or page errors.
- Covers scenes 0 to 6 of `docs/demo/judge-script.md`: enrolment, home and list, editor (checklist, toolbar, Ctrl+B, preview, autosave, send), head review (first version, comment, ask for changes, approve with a signed message accepted), author sees comments and history, head sees what changed, Registrar departments (27) and invitation, security page, and a visitor being sent to sign-in.
- Machine time per scene was 0 to 6 s. The script's "about 12 minutes" is an estimate from the steps; **no person has timed it**.
- Not covered: scene 7 (the article on the public site; the lead has not built it), a real passkey on a real device, a cold database, email.
- The step-up rule (a passkey proof from the last 10 minutes before deciding or inviting) is bypassed in the walk by refreshing the stored proof; in the script it is explained and the recovery is in the failure table.
- Harness slip of mine: the bridge secret was empty in my scratch settings, so the first two walks failed at the approval step. Fixed in the harness, not the portal.

## Gate
tsc and eslint clean; see the STATUS entry for the full list of what was run.
