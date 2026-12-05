# FP-35 A head's invitation must name a real People page in their own department

Date 2026-12-05. FP agent, owner instruction in chat ("yes", to building the check). Decision record: ADR-0036 addendum.

**Objective.** A head can create a faculty account only for a person whose public People page exists and is listed under the head's own department. Before this, a head could type any public page address; nothing checked it, so a head could create an account for someone with no page, or for another department's page.

**How.** The portal asks the public site, over the signed bridge (ADR-0029), one question: "does a People page with this address exist, and in which department?" New route `/api/portal/person` (site side, read only, empty 404 on any failure). The invite service asks it for heads only. The Registrar is not checked: the Registrar may invite before a page exists.

**Paths touched.** Portal lane: `modules/portal/bridge/personLookup.ts` and `personRecord.ts` (new), `registrar/invite.ts`, `registrar/wiring.ts`, `copy.ts`, unit tests. One new route file `app/(site)/api/portal/person/route.ts`, beside the existing `/api/portal/publish`; it adds no schema, no migration and changes no existing route. Needs the lead's review because it sits in the site's route tree.

**Fails closed.** If the bridge is not configured, or the site cannot be reached or answers badly, a head's invitation is refused with a plain message and nothing is written. The Registrar can still invite.

**Risks.** Department name in the CMS must match the name in the portal's department list (compared ignoring case and spaces; a mismatch refuses safely). A head learning about other departments' people: the check runs before any account-status message, and the answer to a head is the same wording for "other department" and "no department set". The live deployment needs `PORTAL_BRIDGE_SECRET` and `PORTAL_BRIDGE_SITE_URL` set before heads can invite.

**Tests.** Unit: 19 head-invite tests, lookup tests, three mutants (done). Browser run on a production build against a scratch CMS database with seeded Sample People: own department works; another department, unknown address and page without department refused with nothing written; bridge switched off refuses a head and still lets the Registrar invite.

**Gate.** Unit, tsc, eslint clean; browser run passes; PR for the lead (base `fp/head-invites`). Not run: real email, live deployment.
