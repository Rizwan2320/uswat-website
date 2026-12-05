# ADR-0036 A head of department invites into their own department, and still confirms

- Status: Accepted by the owner in chat, 2026-12-04 ("each head should invite and confirm"). Changes one control in Addendum C FP-01, which had the Registrar's office invite and the head confirm.
- Context: Only the Registrar's office could invite a person. A head could only confirm. The owner wants each head to invite and confirm for their own department, so the Registrar is not a step for every new colleague. The earlier split was a two-person control against fake accounts: one person issues, another confirms (Addendum C risk table, "Fraudulent account claim").
- Decision: (1) A head sees an "Invite someone" screen at `/portal/department/invite`, using the same service as the Registrar's screen. The scope comes from the session and the database (`head_role` joined to the head's department), never from the request. (2) A head can invite only into their own department, see only their department's invitations, and cancel only those. A request naming another department is refused as an invalid department and creates nothing. (3) The Registrar's office keeps inviting into any department and sees every invitation. (4) Confirmation is unchanged: the head confirms their own department's new accounts, cannot confirm their own account, and the Registrar's office confirms when a department has no active head. (5) Every invitation already records who made it (`invitedBy`), is single use, lasts 72 hours, needs a passkey and a passkey proof from the last 10 minutes.
- Alternatives considered: Keep the Registrar as the only inviter (the original two-person split; safest, slowest). Let heads invite but make the Registrar confirm (keeps two people, but the Registrar becomes the bottleneck again). Heads invite into any department (rejected: no reason for it).
- Evidence: `tests/unit/portal/headInvite.unit.spec.ts` (11 tests; three mutants that remove the department check, the cancel check and the list filter each fail one test). Browser run: `docs/evidence/FP34/`.
- Consequences: One head's account can now both create and approve accounts for its own department. A stolen or misused head account (passkey needed, so it is hard) could add people who look like colleagues. What remains: a head cannot confirm themselves; the Registrar sees every invitation and who it was for; the quarterly access review (ADR-0034) lists everyone with access and lets the head flag people; accounts can be suspended by the Registrar. Not built: an alert to the Registrar when a head invites; the invitation list does not yet show the inviter's name (the id is stored).
- Cost of reversal: Low. Remove the route and the `headDepartment` branch; no data change.
- Reversal trigger: A head account is misused, or the Registrar's office says it cannot see enough of what heads do.
- Owner: Rizwan Khan.
- Review date: after the first user-testing round.
- Prediction: FP34-a, FP34-b in `docs/predictions.md`.

## Addendum 2026-12-05 (FP-35): the page address is checked for heads

- Gap found: ADR-0036 let a head type any public page address (`recordRef`); nothing checked it exists or belongs to the head's department.
- Decision: For a head, the portal asks the public site over the signed bridge whether a People page with that address exists and in which department (`/api/portal/person`, read only). The invitation is made only if the page exists and its department equals the head's (ignoring case and spaces). The Registrar is not checked.
- Fails closed: bridge not configured, site unreachable, rejected or unusable answer: the head's invitation is refused ("could not be reached"), nothing written. Refusal wording for a page with no department is the same as for another department.
- Order: the page check runs before any message about an existing or claimed account, so a head learns nothing about other departments' people.
- Alternatives considered: Copy People departments into the portal database (a second source of truth that drifts). Let the head invite and have the Registrar confirm the page (puts the bottleneck back). Check only that the page exists (still lets a head claim another department's page).
- Consequences: Heads' invitations depend on the public site being reachable and the bridge being configured on both projects. A department named differently in the CMS and the portal list refuses safely until the names are aligned (a lead/owner decision).
- Cost of reversal: Low. Remove the `people` check in `invite.ts`; the route can stay or go.
- Prediction: FP35-a, FP35-b in `docs/predictions.md`.

## Addendum 2026-12-05 (evening, FP-35b): the department is matched by key, not only by name
- Found on the live site: the owner's first People page (`mranwar`) has the department "Computer and Software Technology (DCST)" on the public site, while the portal's list calls it "DCST". The name check refused the head's own department. The bridge itself worked (the page was found).
- Decision: the site's answer now also carries the department's slug (`departmentKey`). A head's invitation passes when that slug equals the portal department's key (both are `dcst` for DCST), or when the names are the same as before. An older site that sends no slug falls back to the name check.
- Why the key: it is the identifier both lists already share, and it does not depend on how the public name is written. It is still data from the site, checked against the head's own department from the portal database, never from the request.
- Risk: a department whose public slug differs from the portal key and whose names differ is refused (safe) until the lead aligns them. Not run against the live site by this agent.

