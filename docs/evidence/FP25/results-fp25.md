# FP-25 results: Resend mailer behind the mail seam

Run 2026-11-29 on one local server (scratch portal database `fp20`) and a local stand-in for Resend's `POST /emails`. Nothing contacted Resend, the live site or the live databases, and no email left this machine.

| Check | Result |
| --- | --- |
| Unit | `tests/unit/portal/resendMailer.unit.spec.ts`: 12 passed |
| Browser, key set (`results/fp25-key.json`) | 7 of 7: emailed, no link on the page, one message received with the bearer key and link, row says sent, emailed link opens the claim page, refused send shows the copy screen, refused invitation kept |
| Browser, no key (`results/fp25-nokey.json`) | 1 of 1: copy screen, the service is never called |
| Typecheck, eslint | tsc clean; eslint 0 errors |

Not run: the real Resend service; a send from the university's domain.
