# FP-35 results: a head's invitation must name a People page in their own department (2026-12-05)

Brief `docs/briefs/fp35-head-invite-check.md`, decision ADR-0036 addendum. Script `scripts/invite-check.mjs` (MODE up or down), seed `scripts/seed-people.sql` (scratch CMS database only: `sample-person-31` Physics, `-40` Botany, `-41` no department). Production build; the app asks its own real `/api/portal/person` route over the signed bridge. Sample people, example.invalid, no email.

## Result
- **Bridge on (run up1): 8 of 8 steps pass, 0 console errors.** A head of Physics invites `sample-person-31` and gets the link. `sample-person-40` (Botany) is refused ("That public page is not listed under your department..."), `sample-person-99` (no page) is refused ("No public page has that address..."), `sample-person-41` (page with no department) is refused as not in the head's department. After the three refusals the database holds exactly one invitation. The Registrar can still invite an address with no page.
- **Bridge off (run down3): 4 of 4 steps pass, 0 console errors.** A head's invitation is refused with "The university website could not be reached to check that address, so the invitation was not made..." and nothing is written; the Registrar can still invite.
- Unit: 141 files, 1881 tests pass (portal head-invite 19, lookup tests added). Three mutants (no page check, no department check, check skipped when the site cannot be asked) each fail a test. tsc and eslint clean.
- Integration: 67 of 68 files pass. The one failure, `tests/int/homeFromCms.int.spec.ts`, is in the public home page (lead's lane): it expects an expiry of `2099-02-01T23:59:59+05:00` and gets `2099-01-31T23:59:59+05:00`, a date-offset assertion. My change touches nothing it reads (the only site-side change is the new route file). Not fixed, not mine; not run on the base branch to compare.

## What was found
- Runs down1 and down2 (bridge off) failed, and that was my script, not the product: the server from the previous run was still running with the bridge on, so the new one could not take its port. Killed by name, run down3 passes. The bridge-on run up1 started with no old server running.
- A screenshot of a head's own invitation showed the list label "Copied by the Registrar". Changed to "Link shown on screen to copy" (both lists use it).

## Steps
| Id | Mode | Result | What it checks |
|---|---|---|---|
| H1 | both | pass | the head of Physics signs in |
| C1 | up | pass | own department page: invitation made, link shown |
| C2 | up | pass | another department's page: refused in plain words, nothing made |
| C3 | up | pass | unknown address: refused, nothing made |
| C4 | up | pass | page with no department: refused, nothing made |
| C5 | up | pass | one invitation only after the refusals |
| R1 | both | pass | Registrar is not checked and can still invite |
| D1 | down | pass | bridge off: a head is refused, nothing made |
| Z2 | both | pass | no console errors |

## Not run
Real email; the live deployment (not deployed until merged and the bridge settings exist); department names in the real CMS against the portal's list (the scratch seed uses names that match, so a real mismatch would refuse safely but is not exercised).
