# Slice 3bf: accounts for a head of department

**Lane:** P3 (governance rule, admin menu and forms). Builds on 3bd (PR #240). No migration.
**Asked by the owner (2026-12-04):** a head of department should have the same Accounts section, for coordinators and contributors only, and the coordinator dropdown should list only the programmes that department has (DCST: its 5).

## What was already true
- A head may create an Editor (coordinator) or a Contributor for their own offices, and the server already refused a coordinator for a programme outside their offices (`TEAM_PROGRAMME_FORBIDDEN`).
- What was missing was the menu, a dropdown limited to the head's department, and any way for a head to give a contributor pages (that field was platform-admin only).

## Changes
1. Menu: a head with an office sees Accounts with Programme coordinator and Contributor (create) and the two "already created" lists. No head link. The Users list already shows a head only their own team.
2. Coordinator dropdown: a head sees only programmes whose owner office is one of theirs (`programmesOfOffices`). Programmes take their department's owner office, so this is the department's programmes.
3. Contributor pages: a head may now give pages of their own offices (field access `adminOrHead`). New rule in the Users hook: only pages newly added by the save are checked, and a page of another office, a missing page or an unknown office is refused with `TEAM_PAGE_FORBIDDEN`. Pages the IT Directorate gave earlier stay and may be removed by the head but never re-added.
4. The page picker shows a head only pages of their own offices; a type they cannot read just has no pages. A head with one office gets it filled in on the contributor form.
5. Tests: unit (helpers), integration (rule), e2e (head signs in: menu, dropdown, picker, saves, server refusal).

## Not changed
- A platform admin sees everything as before. Nothing about publishing, approving or deleting changed.
- The head dashboard already has its "Coordinators of your programmes" board; I did not add a contributors board there.
- A head with several offices must choose the contributor's office in the form (the server refuses a form with none).
