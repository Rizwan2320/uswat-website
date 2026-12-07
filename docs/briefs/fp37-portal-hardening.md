# FP-37 Phase 6 for the portal lane: hardening and evidence

Date 2026-12-06. FP agent. Owner instruction in chat ("the big task, phase 6 for your lane of portal"). Plan v2 P6 (section 11) with Addendum C sections 5 and 6 (AUTH, SES, ABU, SEC-P rules, ASVS 5.0 Level 2). Branch `fp/p6-portal-hardening`.

## Objective
Evidence, with files attached, that the faculty portal is accessible, quick enough, and hard to misuse; every miss is fixed or has a written waiver from the owner. Plan v2 gate G6 items that apply to the portal: NFR-01 (axe and manual pass), NFR-02 (mobile speed), SEC-03 (headers, CSP), SEC-04 (rate limits), plus Addendum C: IDOR test per endpoint (6.1), SEC-P03 inputs, SEC-P04 uploads, SES-02 to SES-06, ABU-01.

## Lane split (my reading; the plan does not assign it, the owner or lead can change it)
- **Mine:** authorisation, inputs and files, abuse limits and sessions on portal paths, accessibility and speed of portal pages, the portal threat model and ASVS subset.
- **Lead's (shared files or whole repo):** site-wide headers and CSP (`next.config.ts`, proxy), repo-wide secret and dependency scans, load tests against staging, the G6 gate. For these I measure what the portal sends today and hand the lead a ready patch; I do not edit the shared files.

## Slices (each ends with a results file in `docs/evidence/FP37/`, its predictions row written first)
1. **Authorisation.** Every portal page against seven callers (visitor, faculty, other-department faculty, head, other-department head, delegate with and without scope, Registrar): expected outcome written in a table before the run. Every action that takes an id (work, article, course, profile, subject, delegation) called by the wrong person: no change, no data returned.
2. **Inputs and files.** Import file limits (200 KB, 500 records, wrong type, binary, huge line), spreadsheet-formula text in exported CSV, HTML and script text in profile, article, work and course fields on the portal and in what the bridge sends, size limits on every text field, outbound lookups (host allow-list, timeout, no redirect off-list).
3. **Abuse and sessions.** Sign-in, recovery-code and invitation-link guessing; the lookup buttons (DOI, ORCID) and "Update my public page" called in a loop; cookie flags; a request from another origin; idle and absolute timeouts; a revoked session refused on the next request.
4. **Accessibility and speed.** axe on every portal page type at 1366 and 390 px (FP-31 is the baseline), keyboard pass, Lighthouse mobile, time to first byte of signed-in pages on a production build. A small load run only if `k6` is present; numbers are indicative (local machine, scratch database).
5. **Threat model and ASVS 5.0 L2 subset.** STRIDE table for the portal (visitor, faculty, delegate, head, Registrar, bridge, database, CI), ASVS items marked pass, fail or not run with links to slices 1 to 4.

## Paths touched
`docs/briefs`, `docs/evidence/FP37/**`, `docs/predictions.md`, `docs/STATUS.md`, and only where a slice finds a fault: `modules/portal/**`, `modules/identity/**`, `app/(portal)/**`, their tests. No schema, tokens, routes, public site, Vercel settings or live data.

## Risks
- A test that asserts what the code does instead of what the rule says. The expected table is written from Addendum C and the roles before the run.
- A fix that changes behaviour the owner already tested live (publications, profile, invitations). Every fix gets its own small commit and the FP-33 walk is rerun.
- Local numbers read as deployment numbers. Every speed result says "local, indicative".

## Tests and gate
Per slice: the matrix or script, run on a production build with a scratch database and the stand-in public site (the FP-33 harness), results kept even when they fail. Gate: slices 1 to 5 recorded; zero cross-account reads or writes; each NFR/SEC item marked pass, fail or not run; no fail without a fix or a waiver. PR to the lead, not merged by me until slice results are in (ADR-0027 lane rule).

## Not in scope
Third-party penetration test, malware scanning, row-level security (all tier P), real devices, the live deployment, real email, screen-reader runs (no tool here; listed as not run).

## Slice 3 follow-up (2026-12-07): limits on "Update my public page" and the lookups
- **Objective.** Close observation 1 of slice 3: one signed-in person can press "Update my public page" or the lookup buttons without limit. The owner left the call to me.
- **Paths touched.** `modules/portal/bridge/{service,wiring}.ts`, `modules/portal/publications/{service,actions}.ts`, one new pure file `modules/portal/publications/lookupLimit.ts`, one line of copy (`copy.ts`, error `busy`), their unit tests, `docs/evidence/FP37/**`, `predictions.md`, `STATUS.md`. No migration, no table, no dependency, no route, no schema.
- **Design.** (a) The public-page button: a forced send is skipped (answers `unchanged`) when the stored last send succeeded with the same message less than 10 s ago. It reuses `public_sync`, so it holds across servers. Sends after an approval and sends after a change are not affected. (b) Harvest and DOI lookup: at most 30 a minute for each person, one shared count, answer `busy`. It is kept in the server's memory, so it limits a loop on one warm server, not the sum over several; a stored counter would need a migration on the live database, which I am not doing without the owner. Said plainly in the results.
- **Three-in, two-out.** Nothing is added that has to be run or kept (no table, no job, no package). It lets us drop two open items: observation 1 of slice 3 and the "no limit" line in the threat model.
- **Risks.** A person who really presses twice gets `unchanged`, which is true (the same message was just sent). A person with a legitimate burst of lookups (30 in a minute is far above hand use) sees "busy". The memory limiter resets when the server restarts.
- **Tests and gate.** Unit tests for the window, the gap and both actions; then the slice 3 script rerun on a production build to see the loops stop. Gate: type check, lint and unit tests green; slice 3 groups 3a, 3b, 3c unchanged except 3c2.

