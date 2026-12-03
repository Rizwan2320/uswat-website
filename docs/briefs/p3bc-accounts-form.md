# Slice 3bc: creating heads and coordinators from the dashboard

**Lane:** P3 accounts (`apps/web/src/governance/**`, `src/admin/**`, the Users role field), one new e2e spec. No migration, no route change.
**Asked by the owner (2026-12-02, four screenshots, while testing Step 1 "create a head of department account"):**
1. "Add a department" listed no departments or programmes.
2. The Role list offered Platform Admin, Site Manager, Approver, Editor, Contributor, Auditor. He asked whether a platform admin can create another platform admin, wants programme coordinators created directly by the platform admin, wants Site Manager and Editor gone, and Approver called "head of department".
3. The head form said "Head of #2, #1 / This account opens: #2, #1".
4. The "Heads of department" list looked odd, with two "Create head account" buttons.

## What was found (Neon `main`, read-only queries; local build)
1. Payload's `draft=true` reads the versions table. Eight Sample departments and two programmes on `main` have no version rows, so the roster and the picker cannot see them. Two blank drafts (#1, #2) are the only ones that do appear.
2. A blank draft department takes the placeholder office "it directorate", so one head account matches both drafts. That is why the form named two pages and the list showed two buttons.
3. Roles: Editor is the coordinator role (a coordinator is an editor linked to programmes), so it cannot be removed. Site Manager is used in policy, staff access, operations and 32 test files; removing it needs a migration and about 85 edits, so it is hidden for new accounts instead (an existing account keeps showing its own role).
4. Today a platform admin may give any role, including Platform Admin.

## Changes
- Names: `approver` is shown as "Head of department or office" (registrar and finance heads use it too), `editor` as "Programme coordinator"; Urdu words follow (draft, native reader needed).
- `roleChoices` + a `RoleField` admin component: a platform admin is offered every role except Site Manager; a head is offered Programme coordinator and Contributor only; the account's current role always stays selectable.
- A department that is not named and published shows "Name and publish it first" instead of a create button.
- The platform admin's dashboard gains "Programme coordinators", every programme with its department and a "Create coordinator account" button.

## Risks
- Data on `main` is not fixed by this change. Writing to the owner's database needs the owner's go-ahead (asked in chat).
- Platform Admin stays offered to platform admins: restricting it is a policy decision for the owner.
- Site Manager is hidden only in the form; the API still accepts that value. Unchanged on purpose.

## Tests
`tests/unit/roleChoices.unit.spec.ts`; `tests/unit/accounts.unit.spec.ts` (label); `tests/e2e/admin-accounts.e2e.spec.ts` (blank draft has no button, published department opens the right form, role list, coordinators list, new head signs in). Gate: tsc, eslint, unit and the new spec pass; CI green.
