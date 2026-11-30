# FP-24 results: departments, heads and the Registrar fallback

Run 2026-11-29 on one local server (portal scratch database `fp20`, Sample people, example.invalid). Nothing touched the live site or the live databases, and no email was sent anywhere.

| Check | Result |
| --- | --- |
| Integration, portal database | `tests/int/identity` on fresh databases: the 20 new FP-24 tests pass (list of 27, role rules and log, fallback rules, screens, invite and person form use the list); whole identity suite and `tests/unit`: 1602 passed |
| Migration 0021 | applied, rolled back and applied again inside the identity suite |
| Browser, the whole flow | `results/fp24-run.json`: 22 of 22 on the second run (invite into a department with no head, notice shown, person claims, Registrar confirms as fallback, Registrar makes a head, the next person is confirmed by that head and no longer shows for the Registrar, head's department page, Departments screen closed to a head, phone width) |
| First browser run | 21 of 22: the Departments table made the page scroll sideways at 390 px. Fixed (`.portal-table-wrap { position: relative }`) |
| Typecheck, eslint | tsc clean; eslint 0 errors |

Not run: the live portal database (0019 to 0021 not applied there); real email; `tests/unit/env.unit.spec.ts` fails without environment variables (pre-existing).
