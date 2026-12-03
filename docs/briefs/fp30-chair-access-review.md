# FP-30 brief: chair quarterly access review (portal lane)
Written 2026-12-02, before any code. Owner: Rizwan Khan ("go ahead" after the options of 2026-12-01). Agent: FP. Branch `fp/access-review` (stacked on `fp/judge-demo-kit`, PR #231).

## Objective
Addendum C section 5.6 says departure ends access the same day and that **each chair reviews access every quarter**. The same day part is built (FP-22). The quarterly part is not: a head can see a list of people in "My department" but cannot say "I have checked these", and nobody can tell which departments have done it. Build the review so that a judge can see the control working, and a real chair could use it.

## What it does
- **Head, `/portal/department/review`:** for the current quarter, every person in the department except the head (the head cannot attest their own access), with what a person has: state, roles (head, reviewer), delegations they have given or received that are still open, passkeys, the date of the last successful sign-in. For each person the head answers "Still needed" or "Ask the Registrar to look", and for the second one writes a reason (1 to 200 characters). Sending the review needs a fresh passkey proof, an answer for every person, and is refused if the department already has a review for this quarter.
- **Quarter:** calendar quarters in Pakistan time (UTC+5, no daylight saving), written `2026-Q4`. A review is due by the last day of the quarter; nothing blocks anyone if it is late, it only shows as not done.
- **Registrar:** the Departments screen gets a column "Access review" (done on a date by a name, or not done this quarter) and a department's page lists the people the head flagged, with the reason. The Registrar acts with the buttons that already exist (roles, mark as left); the review does not change anyone's access by itself.
- **Head's home:** a line "Your quarterly access review is not done" until it is.
- **Record:** `access_review` and `access_review_item`, append-only, with a snapshot of what the head saw (name, state, roles, counts, last sign-in), so a later change to a person does not rewrite what was reviewed.

## Paths touched (portal lane only)
`apps/web/src/modules/identity/sql/0024_access_review.{up,down}.sql` and the migration list, `apps/web/src/modules/portal/accessReview/**`, `modules/portal/departments/**` (the new column and flagged list only), `modules/portal/homeState.ts`, `modules/portal/copy.ts`, `portal.css`, pages `app/(portal)/portal/department/review/page.tsx` and the Registrar department page, tests, `docs/adr/0034-chair-access-review.md`, `docs/evidence/FP30/**`, this brief, `docs/STATUS.md`, `docs/predictions.md`, and a line in `docs/demo/judge-script.md`.

## Risks
- A head reading another department: the store takes the department from the head's own account, never from the request. Test: two heads, each refused the other's.
- Counting wrongly: delegations that are revoked or expired must not count; a person who left must not appear. Tested against rows with each state.
- Quarter edges: a review sent at 23:30 on 31 December Pakistan time (18:30 UTC) belongs to Q4, one at 00:30 on 1 January to Q1. Unit-tested at the edges.
- Double submission: unique `(department, quarter)` plus a transaction; the second gets "already done".
- The head with no one to review: allowed, recorded as zero people (a department of one is still a department).
- Migration 0024 is not applied to the live database; it joins 0019 to 0023 in the go-live order (owner told first).

## Tests and gate
Unit: quarter function, decision rules (every person answered, reason length, no unknown or duplicate person, no self). Integration on a fresh database: migration up, down, up; own department only; counts; snapshot; append-only; one per quarter; the Registrar's view and the flag list; refusal without a fresh passkey. Browser walk with the seeded judge accounts (head reviews, Registrar sees it, second try refused). tsc, eslint, build. Gate: all pass, evidence and "not run" listed in `docs/evidence/FP30/results-fp30.md`.

## Not in scope
Email or notices to the Registrar (a notice kind needs a constraint change; the Registrar sees the column), the Registrar reviewing heads, reviewing delegations in bulk, export to a file, a reminder schedule, a late flag in red, real HR data.
