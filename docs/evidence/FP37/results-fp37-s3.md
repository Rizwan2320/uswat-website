# FP-37 slice 3 results: guessing, loops, cookies, other origins, timeouts and revoked sessions (2026-12-07)

Brief `docs/briefs/fp37-portal-hardening.md`. Predictions `FP37-3a`, `FP37-3b`, `FP37-3c` in `docs/predictions.md` (written before the runs, actuals filled in after). Script `scripts/abuse.mjs`, final results `results/abuse-run2.json`. Run 1 (`results/abuse-run1.json`: 51 pass, 2 fail, 6 recorded) is kept: both fails were my script, not the portal (see "Run 1 and run 2"). Production build, scratch Postgres, a stand-in public site, Chromium with a virtual passkey, Sample data only. Time was moved by editing timestamps in the scratch database, never by waiting.

## Result in one paragraph
54 of 61 checks pass, 0 fail and 7 are recorded, not judged. Guessing a password, a recovery code or an invitation link is slowed or refused with one answer for every kind of failure; the session cookie has the right flags; another origin cannot make the portal act; idle, absolute and shared-computer timeouts end a session on the next request; and a session revoked in any of seven ways, or a delegation that expired or was withdrawn, stops working on the next request. No code change is needed. One real gap is recorded for the owner (observation 1): nothing limits how often one person can press "Update my public page" or the lookup buttons.

| Group | Checks | Result |
| --- | --- | --- |
| 3a Password and passkey guessing | 8 | Three wrong passwords answer 401, then 429. A new address for every attempt does not lift the per-account delay. The right password sent during the delay is refused too. Known and unknown email give identical statuses and identical bodies. A passkey still signs in during the delay (so a locked-out person is not shut out). From one address with a new unknown email each time, our per-address delay answered 429 after 22 wrong answers (bursts of 3, 10.4 s apart) |
| 3a6 Recovery-code guessing | 6 | Right code with a wrong password adds nothing to the lock. Right password with five wrong codes locks the account; the correct code is then refused with the same `{"message":"Invalid credentials"}` 401 as every other failure; the 10 codes stay unused. With the lock back-dated 20 minutes the correct code works, uses one code and ends all older sessions (3 to 1). The same code a second time is refused |
| 3b1 Cookie | 5 | `__Host-portal.session_token`, HttpOnly, Secure, SameSite=Lax, Path=/, no Domain, Max-Age 43200, a 32-character opaque value, on both passkey and recovery sign-in. `get-session` and pages carry `no-store` |
| 3b2 Other origin | 9 | A server action with `Origin: https://evil.example` or `null` answers 500 (Next's own refusal) and changes nothing. `revoke-other-sessions` and `sign-out` with a foreign origin answer 403 `INVALID_ORIGIN`, sessions 4 to 4. No `Access-Control-Allow-Origin` on `get-session`, a preflight or a page. Controls with the portal origin work |
| 3b3 Timeouts | 10 | Idle 29 min ok, 31 min ended. Absolute 11 h 59 ok, 12 h 01 ended. Shared computer: 14 min ok, 16 min ended; not shared 16 min ok. Head of department 31 min ended. For every ended session the page, `get-session` (401) and an action all agree and the row is gone |
| 3b4 Revocation | 11 | Revoke one device, revoke others, sign out everywhere, "This wasn't me" (one alert written), a recovery sign-in, a deleted row, a suspended account: the other cookie is refused on the next request by a page, `get-session`, a read action and a write action; 0 rows written by the refused write |
| 3c1 Delegation | 5 | Expired grant: refused on the next request, same answer as no grant. Withdrawn: refused on the very next request. Grantor suspended: delegate refused, access back when the account is active again. A grant to oneself (`self`), to an unknown address (`unavailable`) and for 91 days (`invalid`) |
| 3c2 Lookup and send loops | 3 | Run 2: recorded, no limit (observation 1). Run 3, after the follow-up below: judged, see the follow-up |
| 3c3 Invitation and claim guessing | 4 | 100 random well-formed tokens plus a used, a withdrawn and an expired one all get the same page (slowest 18 ms). 12 malformed shapes never answer 5xx. The claim action answers `unavailable` for used, withdrawn, expired and random tokens; users 5 before and after. The open invitation shows the claim form |

## Run 1 and run 2
Run 1 recorded two fails, both from my script: (1) it demanded a standard `Retry-After` header from the library's own 429, which sends `x-retry-after` instead; the check is now split into "who answered" and "does our own 429 carry `Retry-After`" (it does, `1`); (2) the per-address test paced attempts 3.5 s apart, and the library limiter, which forgets an address only after 10 quiet seconds, kept answering 429 itself, so only 18 failures were counted by our throttle. Run 2 sends bursts of 3 with 10.4 s of quiet. Other script faults fixed on the way (a new browser page has no virtual passkey, a wrong variable, a missing approved ORCID, a repeated declaration) changed no portal behaviour. No portal code was changed in this slice.

## Observations
1. **No limit on "Update my public page" or on the lookup buttons (low to medium). Closed by the follow-up below.** 30 presses in 273 ms: 30 of 30 were sent and the stand-in site log grew from 3 to 33 lines. 40 ORCID searches and 41 DOI lookups were never stopped (the DOI loop only shows the failure path, no internet here). One signed-in person can therefore make the portal send the public site, Crossref and OpenAlex as many requests as they like. The public-site receiver is idempotent, so this is a load and courtesy problem, not a data problem. The owner left the decision to me and I made the fix (follow-up below).
2. **A grantor can tell whether an address has an account (low).** The delegation form answers `unavailable` for an unknown address and accepts a known one, so any signed-in faculty member can test whether a staff address has an account. Fix if wanted: accept the grant for any address and make it usable only when an account exists, as the invitation flow already does.
3. **The library's own 429 uses `x-retry-after`, not `Retry-After`.** Ours uses `Retry-After`. A client that honours only the standard header would not wait for the first. Not our code; recorded.
4. **A server action with no Origin header is accepted.** Browsers always send Origin on a cross-site POST and the cookie is SameSite=Lax, so a browser cannot be made to do this; a hand-made request already has the cookie. A foreign origin answers HTTP 500 rather than 4xx, which is Next's own check; it works, but makes a noisy log line. A separate CSRF token on top of the Origin check (the earlier open item) is still not built.
5. **Library limiter and our throttle count differently.** The library's limit (3 sign-ins per 10 s per address) speaks first, so our per-address delay (free 20, then up to 5 min) is only reached with spaced bursts. Both are active in production, which is stricter, not weaker.

## What this does not show (not run)
- Real outbound traffic: Crossref and OpenAlex loops (no internet here), real email delivery of recovery or invitation messages.
- Real browsers other than Chromium, real devices, a real passkey device.
- Load or staging runs and the live site (the lead's lane and gate).
- Client-address handling behind the real proxy: `x-real-ip` and `x-forwarded-for` spoofing on Vercel was not run; the scratch server was reached directly.
- Waiting in real time: timeouts were tested by moving stored timestamps, so the clock arithmetic is shown, not a 12-hour wait.

## Follow-up (2026-12-07): limits added for observation 1
Brief section "Slice 3 follow-up", prediction `FP37-3d`. Code: a forced "Update my public page" is skipped (answers `unchanged`) when the stored last send succeeded with the same message less than 10 s ago (reuses `public_sync`, so it holds across servers; a send after an approval or after a change, or after an error, is not affected). Harvest and DOI lookup share 30 a minute per person, answer `busy`, counted only when an outside service would be called (a bad DOI is not counted). The 30 a minute is kept in server memory: it stops a loop on one server, not the sum across several, because a stored counter needs a migration on the live database, which I did not do without you. No table, package or route added.

Checks: unit tests (window, gap, both actions; two deliberate breaks of the code each fail a test), type check and lint clean, then the whole slice 3 script on a new production build, run 3 (`results/abuse-run3.json`): 59 pass, 0 fail, 4 recorded (the same four observations as before).

| Check | Before (run 2) | After (run 3) |
| --- | --- | --- |
| "Update my public page" x30 | 30 sent, site log 3 to 33 | 1 sent, 29 `unchanged`, site log 3 to 4; after 10.5 s the next press sends (control) |
| DOI lookup x41 | none stopped | 30 reach the service, 11 `busy` |
| ORCID search x40 (after the window cleared) | none stopped | 30 `ok`, 10 `busy`, rows 1 to 6 |
| ORCID search right after the DOI burst | not checked | `busy` (one shared count) |
| Groups 3a, 3b, 3c1, 3c3 | pass | pass, unchanged |

Limits that remain: the 30 a minute is per server process (a person spreading calls over many servers could exceed it); a failed send is retried on every press (the site is only asked, and answers fast); the sign-in guessing limits are unchanged. Not run: a fleet of servers, a real Crossref or OpenAlex, the live site.
