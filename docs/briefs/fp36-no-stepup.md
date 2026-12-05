# FP-36 Remove the 10-minute passkey re-confirmation

Date 2026-12-05. FP agent, owner instruction in chat. Decision record: ADR-0037.

**Objective.** A person who is signed in with a passkey is not asked to confirm the passkey again before inviting, confirming, deciding or changing sign-in methods.

**Paths touched (portal lane).** `modules/identity/gate.ts` (one setting, read in `isFresh` and in the gate), tests (`stepUp.unit.spec.ts` and one `pageGuard` test now run with the setting on; new `stepUpOff.unit.spec.ts`), ADR-0037, docs. No schema change, no migration, no route change, no copy change (the "Confirm it is you" cards only appear when the proof is stale, so they stop appearing).

**Risks.** A weaker position than ADR-0033/0034 (stated in ADR-0037). A path that still asks (checked in the browser with the proof set three hours old). The setting being switched on by mistake (it must be exactly `on`).

**Tests.** Unit: default off allows all seven sign-in changes and `isFresh` for stale, missing and unreadable times; password-only and no session still refused; `PORTAL_STEP_UP=on` brings the old rules back. Browser run on a production build with the proof set three hours old: a head and the Registrar invite without any confirmation.

**Gate.** Unit, tsc, eslint clean; browser run passes; PR for the lead. Not run: the live deployment; real devices.
