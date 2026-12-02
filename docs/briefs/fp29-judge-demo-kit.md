# FP-29 brief: judge demo kit (portal lane)
Written 2026-12-01, before any code. Owner: Rizwan Khan. Agent: FP. Branch `fp/judge-demo-kit` (stacked on `fp/article-editor`, PR #217).

## Objective
The organisers of the final round judge design, every feature and deployment readiness, and the date is not fixed (expected about 15 to 17 December). The portal should be demonstrable in about 12 minutes by someone who has never seen it, with accounts that are ready and a way to know, shortly before, that it is up. Three things, all Sample data and all read-only or local:
1. **Judge accounts and examples**: a seed script that makes five Sample accounts (Registrar, two heads, two faculty) with roles, departments and a link to a public page, plus four articles in different states (waiting for review, draft, published, returned with comments).
2. **Pre-demo check**: one command that makes read-only requests to a deployed portal and says whether it is ready: the sign-in page, the portal's own health answer (which also wakes the database), the pages that must refuse an unsigned visitor without an error, and timings.
3. **Judge script**: `docs/demo/judge-script.md`, about 12 minutes, in the order a judge sees things, with what to say, what should appear, and what to do if it does not.

## Paths touched (portal lane only)
`apps/web/scripts/portal-judge-seed.ts`, `apps/web/scripts/portal-predemo.ts`, `apps/web/src/modules/portal/demo/**`, `apps/web/src/app/(portal)/portal-api/health/route.ts`, `apps/web/tests/unit/portal/predemo.unit.spec.ts`, `docs/demo/**`, `docs/evidence/FP29/**`, this brief, `docs/predictions.md`, `docs/STATUS.md`. No lead-lane file, no migration, no new dependency (three-in, two-out: it removes the "which account, which password, what do I click" guesswork and the first-load Neon delay surprise).

## Risks
- Seeding the live database by mistake: the seed uses the same target guard as the other identity scripts (local databases only) and, for a remote one, also needs `PORTAL_JUDGE_CONFIRM` equal to the database name. I will not run it against the live database; that is the owner's decision.
- The password for the judge accounts is never written into the repo; it is read from `PORTAL_JUDGE_PASSWORD` (12 or more characters).
- The check must never write: GET only, and it sends no credentials.
- The script must be true: every claim in it is rehearsed in a browser against the seeded accounts, and anything that depends on the lead (articles on the public site) is marked "only if".

## Tests and gate
Unit tests for the check's decision rules (fake fetch); seed run on a fresh scratch database, twice (the second run changes nothing); the check run against the local server (and against the live portal only if the network allows, read-only); a browser rehearsal of every scene in the script; tsc, eslint, production build. Gate: the rehearsal passes and the results file says what was not run.

## Not in scope
Seeding or changing the live database, real email, anything on the public site, new portal features.

## Change after the first local run (2026-12-02)
The session endpoint answers 401 to an unsigned request and never touches the database without a cookie, so a read-only check could neither pass on a healthy portal nor wake Neon. A POST sign-in would do both but counts as a failed attempt, which the check must never cause. So the portal lane gets one GET route, `/portal-api/health`: 404 when the portal is off, `{"ok":true}` 200 when `select 1` answers, `{"ok":false}` 503 otherwise, no error text, `no-store`.
Three-in, two-out (rule 9): in, one route; out, the "sign in once as a judge five minutes before" warm-up step in the script and the guess about whether the database is awake from page timings.
