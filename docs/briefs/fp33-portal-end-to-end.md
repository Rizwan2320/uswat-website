# FP-33: the whole faculty portal, end to end, before user testing

**Objective.** Run the portal as a first-time user would, from invitation to a published profile, article and access review, in a real browser against a production build, and find what stops a person from finishing. The owner asked for this before user testing starts (2026-12-04).

**Paths touched.** Read-only on the app unless a defect is in the portal lane (`modules/portal/**`, `app/(portal)/**`); then a small fix in its own commit. New: `docs/evidence/FP33/` (scripts, results, screenshots), `docs/predictions.md`, `docs/STATUS.md`, `docs/testing/user-testing-readiness.md`.

**What runs.**
1. Map: every route (29) as visitor, faculty, head, Registrar, a second faculty. Done; `docs/evidence/FP33/results/inventory.json`.
2. Journey (`scripts/e2e.mjs`): visitor checks; Registrar invites a new person; the person claims, adds a passkey, waits; the head confirms; the person uses every page (profile, publications, courses, CV, delegation, notices, security, articles); the head reviews and decides; the head's access review and the Registrar's view; sign out and back in with a passkey and with a recovery code; every page at phone width.
3. The existing suites again on this branch: unit tests and the identity integration tests.

**Risks.** Anything that needs the internet from a page (DOI lookup, ORCID) cannot succeed here: I test that it fails in words a person can act on, not that it works. A virtual passkey is not a real device. One server, one database; no email is sent. A fix made during the run changes the build, so the run is repeated from the start after any fix.

**Gate.** Every step passes or has a named defect with a decision (fixed, or listed for the owner or lead). Nothing is called ready on a step that was not run. Output: `docs/testing/user-testing-readiness.md`, what is safe to hand to a tester and what to tell them.

**Not in scope.** The public site, the live database, real accounts, real email, load testing, a real device, a screen reader.
