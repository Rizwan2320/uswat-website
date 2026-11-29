# FP-24 Departments: a fixed list, heads assigned by the Registrar, a fallback, and a department view

Date 2026-11-29. FP agent, owner instruction: use the list of departments (not programmes) because departments have heads, and "go ahead for fallback if no head of department exists". Spec: Addendum C FP-01 (head confirms), section 5.6.

## Problem
Routing is by the department name text on each account, compared ignoring capitals. The Registrar typed that text, so a slight difference ("Dept of CS") hides a new person from every head. Heads and reviewers can only be made by an operator command. A department with no head leaves new people waiting for ever. A head cannot see their own department, and nobody can see which departments have a head.

## Design
- **One list.** Table `department` (migration 0021), seeded with the owner's 27 departments (list sent 2026-11-29; the one the owner called invented is marked Sample and shown with a Sample tag). Programmes are not listed. Each has a short key for addresses.
- **Invite screen.** Department is picked from the list, not typed. The server accepts only a listed name and stores it exactly as listed. The screen says when the chosen department has no active head.
- **Registrar "Departments" screen** (`/portal/registrar/departments`): per department the active heads, reviewers, active faculty, people waiting; accounts whose department is not on the list are counted and linked. Per department the Registrar assigns or removes a head or a reviewer among that department's active faculty. Fresh passkey; not for yourself; every change logged in an insert-only `role_change` table.
- **Fallback.** A new account whose department has no active head is confirmed by the Registrar's office, on the same "Confirm new faculty accounts" page, marked as the fallback. Once a department has an active head, that head does it and the fallback no longer applies. The decision log says whether it was a fallback (`account_review.fallback`).
- **Head's "My department" page** (`/portal/department`): the department's people with their state (active, waiting, suspended, left) and role tags.
- **Registrar's person form:** the department field becomes a pick from the list (the server refuses an unlisted name).
- **Not changed:** how reviews of profiles are routed (same department, reviewer role); the operator command stays as a fallback. A department rename is not built (a rename must also update accounts; today it is a migration).

## Paths touched
Portal lane only: `identity/sql/0021_*`, `identity/migrate.ts`, `portal/departments/**` (new), `portal/activation/**`, `portal/registrar/**` (invite, form, pages), `portal/copy.ts`, `app/(portal)/portal/{registrar/departments,department}/page.tsx`, home link, tests, docs.

## Risks
A head assigned by mistake can confirm accounts in their department (fresh passkey, log, removable at once); the fallback lets the Registrar confirm people they invited (same person invites and confirms; the plan separates these, so the log marks fallback and the screen says so); the owner's list is the source of names, and "DCST" is used as given (formal name to confirm).

## Tests
Unit: the seeded list (27, unique names and keys, one Sample). Integration on a clean portal database: role assignment rules and log; head needs an active listed-department account; fallback eligibility (no head, head present, head left, subject in own department, not self, not a stranger); invite refuses an unlisted department and stores the canonical name; department counts. Browser: Registrar invites into a headless department, the Registrar confirms as fallback; assigns a head; the next person in that department is confirmed by the head and the Registrar can no longer; the head's department page.

## Gate
Local run green; PR open (stacked on FP-22 and FP-23); nothing applied live. Prediction rows FP24-a to FP24-e.
