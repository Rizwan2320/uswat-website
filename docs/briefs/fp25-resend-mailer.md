# FP-25 Real sending behind the mail seam: a Resend mailer, off until configured

Date 2026-11-29. FP agent. Owner instruction: use a demo (free) email account now so the portal can be tested end to end, and swap in the real domain later. The university's domain is not ready (owner, 2026-11-29).

## Objective
Add one more `Mailer` (Resend, over its HTTPS API) and choose it from the environment. With no key set nothing changes: the demonstration mailer shows the message on screen. With a key set, the invite screen emails the person and no longer shows the link.

## Design
- `portal/mail/resendMailer.ts`: `fetch` POST to `<base>/emails` with `Authorization: Bearer <key>`, `from`, `to`, `subject`, `text`; 10 s timeout; any non-2xx, network error or timeout returns `{ ok: false, reason: 'failed' }`. The key and the message body are never logged or put in an error. No new dependency (rule 9: nothing added; it lets us remove "copy the message by hand" for the real run).
- `portal/mail/fromEnv.ts`: `PORTAL_RESEND_API_KEY` set means Resend, with sender `PORTAL_MAIL_FROM` (default `onboarding@resend.dev`, Resend's test sender) and optional `PORTAL_RESEND_BASE_URL` (default `https://api.resend.com`, only for tests). A key with an unusable sender or base URL means the demonstration mailer, never a half-configured one.
- `registrar/wiring.ts` uses the chosen mailer. The invite service already falls back to showing the message when a send fails, so a refused send (for example the test sender writing to someone other than the account owner) never loses an invitation.
- Swapping to the real domain later is one environment value (`PORTAL_MAIL_FROM`) plus a verified domain in Resend; no code change.

## Paths touched
Portal lane only: `portal/mail/**`, `registrar/wiring.ts`, tests, docs, evidence `docs/evidence/FP25/`.

## Risks
- Not run against the real Resend service (no account yet). Run against a local fake that answers as the documented API does; the first real send is a separate, owner-run step.
- The Resend test sender delivers only to the account owner's own address (I believe; to be checked at sign-up). A refused send falls back to the copy screen.
- The sender and the key are secrets/config: Vercel project settings (lead lane), never the repo.

## Tests
Unit with a fake `fetch`: request shape, success, 4xx, 5xx, network error, timeout, key never in any result or thrown message; env selection (no key, key only, bad sender, bad base URL). Browser: the invite flow against a local fake Resend service, with the screen saying "emailed" and showing no link; and with the fake refusing, the copy screen.

## Gate
Unit and browser checks pass; tsc and eslint clean; STATUS lists the owner's setup steps and says "not run against the real service".
