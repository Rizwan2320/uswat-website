# FP-33 results: the faculty portal end to end (2026-12-04)

Brief: `docs/briefs/fp33-portal-end-to-end.md`. Script: `scripts/e2e.mjs`. Final run: `results/e2e-run6.json` (production build, one browser, virtual passkeys, scratch database, stand-in public site). Earlier runs (`e2e-run1..5.json`) are kept because they show what the first runs found.

## Result
- **Run 6: 40 of 40 steps pass, 0 console errors** (run 5 was 38 of 40; runs 1 to 4 found the defects below and script mistakes of mine).
- Phone width (390 px): 18 pages across faculty, head and Registrar do not scroll sideways.
- Unit tests: 121 files, 1624 tests pass (two files need dummy environment variables, as before). tsc clean. eslint clean on touched files.
- Integration tests on this branch: 351 pass (identity, bridge, seed accounts, account board, articles) against scratch databases.

## What the run found, and what was done
| # | What a first-time person would hit | Decision |
|---|---|---|
| D1 | After a profile is approved, the editor still said "draft, not sent". | Fixed: says "Approved and published. Nothing of yours is waiting to be sent." |
| D2 | A suspended or left account that tried to sign in was bounced back to the sign-in page with no message. | Fixed: same notice as a wrong password (the ADR's intent: do not tell outsiders whether an account exists or is closed). |
| D3 | Adding a passkey on a device that already has one gave a generic error. | Fixed: says this device already has a passkey; use another device or a security key. |
| D4 | Delegation "Give access" form: heading shared a grid cell with the email field. | Fixed in CSS; checked in the run 6 screenshot. |

Not defects, recorded so nobody chases them: after an article is decided, the author's working copy returns to draft with the next revision number (by design; the approved text is held separately and queued for the public site). The Word CV is an HTML file served as `application/msword` (Word opens it; it is not a .docx).

## Steps in the final run
| Id | Result | What it checks |
|---|---|---|
| V1 | pass | sign-in page: heading, both ways to sign in, the Sample banner |
| V2 | pass | a wrong password and an unknown email give the same plain message (the page does not say which accounts exist) |
| V3 | pass | every signed-in page sends a visitor to the sign-in page |
| V4 | pass | a made-up invitation link shows the unavailable page and nothing else |
| V5 | pass | a wrong recovery code is refused in words |
| V6 | pass | a page that does not exist shows a not-found page |
| R1 | pass | the Registrar signs in with the password and adds a passkey (first time) |
| R2 | pass | the Registrar creates an invitation and is shown the message once, with the link and the "no email is sent" note |
| N1 | pass | the new person opens the link, chooses a password (a short one is refused), and is sent to sign in |
| N2 | pass | the new person signs in, adds a passkey and lands on a page that says the head must confirm |
| N3 | pass | while waiting, the other pages send the new person back to the waiting page |
| H1 | pass | the head of Physics signs in (first time), sees the new person waiting, and confirms |
| N4 | pass | the new person is let in without signing in again |
| F1 | pass | profile: a wrong ORCID iD is refused with a message tied to the field |
| F2 | pass | profile: fill in English and Urdu biography, interests, office, ORCID; save a draft; the preview shows it |
| F3 | pass | profile: send for review; the page says it is waiting |
| F4 | pass | the head sees the change, compares it with what is public, and approves |
| F5 | pass | after approval the profile shows as published (to the Sample store) |
| F6 | pass | publications: a DOI lookup with no internet fails in plain words and nothing is added |
| F7 | pass | publications: type a work in by hand; it appears under claimed; feature it; update the public page |
| F8 | pass | courses: a bad code is refused with a linked message; a good course is added and can be removed |
| F9 | pass | CV: both layouts show the name, the course and the publication; Word download is a real file; print button is there |
| F10 | pass | delegation: give a colleague access to the profile for 7 days; the colleague sees it; revoke it |
| D2 | pass | delegation in use: a colleague edits the profile for the person; it is recorded with the colleague’s name; the person withdraws it |
| F11 | pass | notices: choose a weekly summary; it is saved and shown again after a reload |
| A1 | pass | the new person writes an article, sends it; the head approves; the stand-in public site received it |
| S1 | pass | security: the sign-in events list shows this person’s sign-ins |
| S3 | pass | security: adding a second passkey on the same device is explained; on another device it works; new recovery codes can be made |
| S4 | pass | security: sign out everywhere ends this session; the passkey signs in again |
| S2 | pass | recovery: signing in with the password and one saved recovery code works once and not twice |
| S5 | pass | after the recovery code the person signs in again with the passkey |
| AR1 | pass | the head reviews access (one person still needed, Nadia flagged with a reason) and sends it |
| AR2 | pass | the Registrar finds the person in search, sees Physics review done and the flagged reason |
| P-nadia | pass | phone width 390: 9 pages do not scroll sideways (nadia) |
| P-head | pass | phone width 390: 5 pages do not scroll sideways (head) |
| P-registrar | pass | phone width 390: 4 pages do not scroll sideways (registrar) |
| Z1 | pass | sign out: the button ends the session and the back button does not show private pages |
| LV | pass | the Registrar records that the person has left: they cannot sign in again |
| Z3 | pass | dialogs the portal opened (a person would see these) |
| Z2 | pass | no console errors or page errors during the whole journey |

## Not run, and why
- A real phone, a real authenticator, or a second real device: only virtual passkeys here.
- Real email: none is sent from this build; invitations and notices are shown on screen as Sample.
- Screen readers (NVDA, VoiceOver, TalkBack), other browsers (Firefox, Safari), other system fonts for Urdu.
- Internet lookups that succeed (DOI, ORCID, OpenAlex): the sandbox has no internet. Only the failure message was tested.
- The live site, the live Neon database and the live Vercel deployment: out of scope by rule; the bridge to the public site was tested against a stand-in that checks the signature.
- Load, many people at once, slow networks other than the FP-32 emulation.
