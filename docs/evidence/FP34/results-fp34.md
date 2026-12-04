# FP-34 results: heads invite into their own department (2026-12-04)

Brief `docs/briefs/fp34-head-invites.md`, decision `docs/adr/0036-heads-invite-own-department.md`. Script `scripts/head-invite.mjs`, runs in `results/`. Production build, scratch databases, Sample people, no email.

## Result
- **Final run (run 3): 12 of 12 steps pass, 0 console errors.** Run 1: 11 of 12 (the one failure was my script counting the expected "not found" for a plain faculty member as a console error; fixed in the script, not the product). Run 2: 12 of 12. Run 3 repeated after the wording fix below.
- Unit: 140 files, 1866 tests pass (11 new for head scope, 2 for the message wording). Three mutants (remove the department check; let a head cancel any invitation; show a head every invitation) each fail exactly one test. Integration: 352 pass (identity, bridge, seed accounts, account board, articles). tsc and eslint clean.

## What was found
A screenshot of the head's invitation showed the message still said "The Registrar's office has invited you". Fixed: a head's message says "Your head of department has invited you"; the Registrar's is unchanged. Run 3 checks it.
Environment, not product: the scratch CMS database was behind the lead's newer CMS migrations (`notices.pin_to_top`), which stopped the production build; brought up to date with `payload migrate` on the scratch database only.

## Steps in the final run
| Id | Result | What it checks |
|---|---|---|
| H1 | pass | the head of Physics signs in (first time) and has the invite link on home and on the department page |
| H2 | pass | the invite page names Physics, offers only Physics (already chosen), and an invitation shows the link once |
| H3 | pass | the head’s list shows the new invitation, waiting to be used |
| H4 | pass | the database records who invited (the head) and the department (Physics) |
| N1 | pass | the person claims the account, adds a passkey and waits for the head |
| H5 | pass | the head sees them waiting and confirms; they are let in |
| L1 | pass | a plain faculty member opening the head’s invite page gets "not found"; no invite link on their home |
| L2 | pass | the head of Botany sees only Botany: one department in the form, and none of Physics’s invitations |
| L3 | pass | a head cannot be talked into another department: the server refuses a Physics invitation from the Botany head and writes nothing |
| R1 | pass | the Registrar’s invite page still offers every department and shows the head’s invitation |
| R2 | pass | the Registrar can still invite into Botany |
| Z2 | pass | no console errors or page errors during the run |

## Not run
Real email (Resend's test sender only reaches the owner's own address; nothing is sent in the scratch run), a real second device, and the live deployment (this change is not deployed until the lead merges it). Not built, stated in ADR-0036: an alert to the Registrar when a head invites, and the inviter's name in the invitation list (the id is stored).
