# FP-23 results: Registrar invites a person

Run 2026-11-29 on one local server (portal scratch database `fp20`, Sample people, example.invalid). Nothing touched the live site or the live databases, and no email was sent anywhere.

| Check | Result |
| --- | --- |
| Unit | whole `tests/unit`: 1316 passed (new: the invitation message and the demonstration mailer) |
| Integration, portal database | identity suite 244 of 244 on a clean database (new: invite, refusals, re-invite, sending and failing mailer, list states, cancel) |
| Migration 0020 | applied, rolled back and applied again inside the identity suite |
| Browser, the whole chain | `results/invite-run.json`: 16 of 16 (Registrar invites, link shown once and not stored, cancel, person claims, signs in, head confirms, person let in, list shows Used, link cannot be reused, existing address refused, phone width) |
| Typecheck, eslint | tsc clean; eslint 0 errors |

Not run: real email sending (no provider chosen, so only the demonstration mailer exists); the live portal database (migration 0020 not applied there).
