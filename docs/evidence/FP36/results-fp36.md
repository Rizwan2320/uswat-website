# FP-36 results: no passkey re-confirmation (2026-12-05)

Brief `docs/briefs/fp36-no-stepup.md`, decision ADR-0037. Script `scripts/no-stepup.mjs` (STEPUP off or on), runs in `results/`. Production build, scratch databases, Sample people, no email. Before every step the script sets the session's last passkey proof to three hours ago.

## Result
- **Setting off (the default), run off1: 5 of 5 steps pass, 0 console errors.** The head of Physics invites without any "Confirm it is you" notice; the security page shows no confirm card; the Registrar invites without confirming.
- **Setting on (`PORTAL_STEP_UP=on`), run on1: 3 of 3 steps pass, 0 console errors.** With the same three-hour-old proof the invite page shows "To invite someone, confirm with your passkey first" and the button is disabled, so nothing was made. This walk does not prove the server refuses a forced request; the unit tests do (`reviewService`, `headInvite`, `stepUp`).
- Unit: 142 files, 1899 tests pass (18 new in `stepUpOff.unit.spec.ts`, one new `pageGuard` test). tsc and eslint clean. Two mutants (remove the switch from `isFresh`; remove it from the gate) fail 2 and 7 tests.
- Integration: see the end of this file.

## What changed
`modules/identity/gate.ts`: `stepUpEnabled()` reads `PORTAL_STEP_UP` (exactly `on`, any case); `isFresh` and the gate's step-up check use it. Tests that cover the old rule (`stepUp.unit.spec.ts`, one `pageGuard` test, the four step-up tests in `identity.int.spec.ts`) now run with the setting on. No other source file changed.

## Not run
The live deployment; real devices. Whether the page copy still mentions 10 minutes anywhere visible: only on the security page's help line (`confirmHelp`), which appears only when the confirm card shows, so not with the setting off.
