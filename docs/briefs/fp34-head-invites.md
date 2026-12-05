# FP-34 Heads invite and confirm in their own department

Date 2026-12-04. FP agent, owner instruction in chat ("each head should invite and confirm"). Decision record: ADR-0036.

**Objective.** A head of department can invite a new colleague into their own department, see their department's invitations and cancel an open one. Confirmation stays with the head (and with the Registrar's office when a department has no head).

**Paths touched (portal lane only).** `modules/portal/registrar/invite.ts` (scope), `registrar/wiring.ts` (head's department lookup), `registrar/InviteForm.tsx` (department chosen when only one), `modules/portal/copy.ts`, `app/(portal)/portal/department/invite/page.tsx` (new), `department/page.tsx` and the home page (one link each), tests, docs. No schema change, no migration, no routes outside the portal.

**Risks.** A head inviting outside their department (tested, refused, three mutants). A head seeing or cancelling other departments' invitations (tested). The control change itself (ADR-0036 states what is lost and what remains). The Registrar's screen must not change for the Registrar (tested).

**Tests.** Unit: 11 for head scope. Existing integration tests for invitations still pass. Browser run on a production build: head invites into own department, the person claims, head confirms, they sign in; a plain faculty member gets "not found" on the page; the Registrar's screen still offers every department.

**Gate.** Unit, tsc, eslint clean; browser run passes; PR for the lead. Not run: real email, real second device.
