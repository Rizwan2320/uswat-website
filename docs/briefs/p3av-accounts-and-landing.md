# Slice 3av: clear accounts, and every dashboard says what it is for

Owner request (2026-11-29): the platform admin makes the accounts of the heads of department; each head gets
their own department page. Each head makes the accounts of the coordinators of the programmes their
department offers; each coordinator gets exactly their programme's page. Every dashboard must say which
department or programme it is for. The owner's list: 27 departments, 40 programmes.

## Objective
Make the account steps hard to get wrong, and make the result visible.

## Today (surveyed, not changed yet)
- Roles exist: head = Approver with `offices` (the department's English name, set on the department by
  `departmentOwnsItself`); coordinator = Editor with `programmes`. A head already creates Editors and Contributors
  (`teamAccess.ts`, `assertProgrammesOwned`). The bar names the person ("You are the head of ...").
- The steps are manual and have traps: the department must be **published** first, then role, then the
  office word, then (for a coordinator) the programme. Nothing shows who already has an account, so a department
  can silently have no head. A coordinator created without an office does not appear in the head's Users list.
  The bar names a coordinator's programme but not its department.

## Changes (no schema change, no migration)
1. **Accounts board.** Platform admin's dashboard: every department, its head(s) or "no head yet", and a button
   "Create head account" that opens the normal Users form already filled in. Head's dashboard: each programme of
   their department, its coordinator(s) or "no coordinator yet", and "Create coordinator account".
2. **The account form says what the account opens.** A box at the top of the Users form (a `ui` field, stores
   nothing): reads `?for=head:ID` or `?for=coordinator:ID` on a new account and fills role, office and programme;
   then, live, "This account opens: Department of Physics", with a warning when the office matches no department,
   the department is still a draft, or the programme belongs to another department. The plain fields stay (the
   existing flow and tests keep working).
3. **A coordinator's office follows the programme.** On save, a coordinator's office is filled from the department
   of their programme(s), so they always appear in their head's team list and the account cannot point at the wrong
   page.
4. **Every dashboard names its page.** "Dashboard for Department of Physics" (head); "Dashboard for BS Physics,
   Department of Physics" (coordinator). The bar names the department of each programme.

## Not changing
Roles, access rules, the head's limits (still enforced in `teamAccess.ts`), passwords (the creator sets the first
password and tells the person), the dashboard as the landing screen (it holds the tray; its first block is the
page link).

## Paths touched
`governance/accounts.ts` (new, pure), `governance/accountBoard.ts` (new), `collections/Users/index.ts`,
`admin/AccountFor/` (new), `admin/EditorDashboard/*`, `admin/RoleBanner/index.tsx`, `governance/roleBoards.ts`
(department name on board items), `governance/whoAmI.ts`; tests; `docs/editor-guide.md`.

## Risks
- Prefilling a Payload form from the address uses the form's field dispatcher; checked in a production build.
- A coordinator's office derived on save changes stored offices of existing coordinators the next time they are
  saved (only to add the department's office; nothing is removed).
- Heads read coordinators for the roster with a narrow server read (name, email) limited to their own programmes.

## Tests and gate
Unit (rules, panels), integration (rosters, office hook, head cannot create a coordinator for another
department's programme), browser (admin to head to coordinator walk on a production build), `tsc`, lint, CI green.

## Left for the owner / not in this slice
- The 27th department (Climate Change and Disaster Management) and the programmes marked "not built" are not in the
  code profiles on this branch; accounts work for any department that exists in the CMS.
- Department and programme **records** are created by the platform admin (Departments, Create New); this slice
  does not create them. Whether to create all 27 departments and 40 programmes from the profiles in one step
  (preview first) is an open question for the owner.
- A one-time first-login password change, and invitation emails, remain out of scope.
