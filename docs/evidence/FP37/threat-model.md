# Threat model for the faculty portal (FP-37 slice 5, 2026-12-09)

Method: STRIDE (spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege) over each actor and each connection, from Addendum C section 6.1. Each cell names the control and where it was shown (S1 to S4 = `results-fp37-s1.md` to `-s4.md`; H = `results/headers-run1.json`; A = `results/audit-run1.json`). "Open" means a gap I found and have not closed. Data is Sample; nothing here was tried against the live site.

## What is protected

| Asset | Where it lives | Why it matters |
| --- | --- | --- |
| Sign-in factors (password hash, passkeys, authenticator seed, recovery codes) | portal database | taking one means being someone else |
| Sessions | portal database, cookie `__Host-portal.session_token` | holding one is being signed in |
| Faculty records (profile, works, courses, CV, articles) | portal database | what the public People pages are built from |
| Approvals (who decided what) | portal database | the trail that makes a change trustworthy |
| Signed message to the public site | portal to the lead's receiver | decides what the public sees about a person |
| Security log and alerts | same database | how a person notices a stranger |

## Who and what can act

| Element | Can do | Trusted to |
| --- | --- | --- |
| Visitor (not signed in) | open sign-in, recovery, claim pages | nothing |
| Faculty member | read and change own records | own records only |
| Delegate | act for one person in one section until a date | that section, that person, until the date |
| Head of department | review and decide on own department | own department only |
| Registrar | invitations, department roles, fixed fields, suspension | all departments; cannot sign in as anyone |
| Bridge (portal to public site) | send the approved text of a person | the receiver, by shared key |
| Database | store everything | the portal server only |
| Build and CI | produce the site and run tests | the repo, the lead |
| Outside lookups (Crossref, OpenAlex) | answer a DOI or ORCID question | nothing (data only) |
| Mailer (Resend, off on live) | send invitation and notice mail | nothing |

## STRIDE table

| Element | Spoofing | Tampering | Repudiation | Information disclosure | Denial of service | Elevation of privilege |
| --- | --- | --- | --- | --- | --- | --- |
| Visitor at sign-in and recovery | Guessing a password, recovery code or invitation link. Controls: per-account and per-address delay, library limit, recovery lock, identical answers for known and unknown email, 32-byte invitation tokens (S3 3a, 3a6, 3c3) | Foreign-origin posts refused (S3 3b2). No CSRF token on top (open, low) | Failed attempts logged once per 10 minutes per account (partial) | Same body for known and unknown email (S3 3a). `get-session` shows the owner's own token (low, A15.3.1) | Throttles slow a guesser and could slow a victim; a passkey still signs in during the delay (S3 3a) | Password-only session sees no signed-in page (S1, unit: gate) |
| Faculty member | Stolen cookie: signed, HttpOnly, Secure, SameSite=Lax; ended by idle, absolute, revoke (S3 3b1, 3b3, 3b4) | Own records only; 179 attacks on 39 actions refused, 0 tables changed (S1) | Approval trail kept (code read); refusals not logged (open, 16.3.2) | Another person's data answers 404 (S1) | 30 lookups a minute, one public-page send per 10 s (S3 follow-up) | Cannot approve own change or reach another department (S1) |
| Delegate | Grant to oneself, unknown address, over 90 days refused (S3 3c1). The form tells a grantor whether an address has an account (open, low) | Only the granted section; other sections 404 (S1) | The page names who is acting for whom | Delegation page lists access received only (S1) | none specific | Expired or withdrawn grant refused on the next request (S3 3c1) |
| Head of department | Same sign-in as faculty, idle timeout same 30 min (S3 3b3) | Decides only own department; other heads get 404 (S1) | Decision and decider kept (code read) | Sees own department only (S1) | none specific | Cannot activate, invite or decide outside the department (S1) |
| Registrar | Same sign-in; the strongest account, so the one whose loss costs most | Fixed fields, leaving and department roles only here (S1) | Actions kept with the account (code read) | Sees all departments by design | Can suspend any account, including the owner's (named risk) | No action in the portal signs in as another person (code read; not tried). Live: one Registrar-role account exists for the owner's friend, chosen by the owner |
| Bridge | Tampered, foreign-signed, unsigned, stale or future messages answer the same empty 404 (S2 F) | 18 of 18 bad shapes refused; an extra field ignored (S2 F) | Send state kept (`public_sync`, S3 follow-up) | A message carries only approved public text | Replay of the same message inside 5 minutes is accepted; an older message replayed after a newer could restore older text (open, low, S2 observation 1) | A message cannot do more than update a People page (S2 F) |
| Database | Connects as the owner role (open: no least privilege, no row-level security) | Parameterised queries; fixed table names only in `purge.ts` and the registrar delete (code read) | Log table not append-only (open, 16.4.2) | Passwords scrypt; recovery codes scrypt for new sets, 50 bits (6.5.2 fixed 2026-12-09; old sets stay salted SHA-256 until regenerated); invitation tokens stored as SHA-256 | Per-person limits keep one person from flooding it | Not reachable except through the portal server |
| Build and CI | Repo rule: no secrets or personal data committed | Lead merges; portal-lane PRs by me after CI, fast-forward only (ADR-0027) | Git history | Secret scan of history not run | none | **Open:** Next.js 16.3.3 is behind fixes for 3 critical and 2 high advisories (A, 15.2.1); no audit step in CI (15.1.1) |
| Outside lookups | Host allow-list, https only, no credentials (unit test, code read) | Answers treated as data; length and type checked (S2 D) | none | Only a DOI or ORCID goes out | Timeout, size cap, `redirect: error`; share 30 a minute with harvest (S3 follow-up) | none |
| Mailer | Sender pattern refuses CR and LF (code read) | Off on live | none | If switched on, notices could reach the two addresses the owner chose (named risk) | none | none |
| Browser (all roles) | `X-Frame-Options: SAMEORIGIN` on every answer (H) | **Open:** no Content-Security-Policy, so nothing limits a script if one ever ran (3.4.3). No script ran from any typed text (S2 C) | none | `nosniff`, `Referrer-Policy`, `no-store` on signed-in pages (H) | none | none |

## Largest remaining risks, in order

1. Next.js 16.3.3 against five critical or high advisories (A). Reachability here is not checked; the server-actions denial of service applies to every portal action.
2. No Content-Security-Policy: a future script injection would not be contained. No injection was found (S2 C).
3. Credentials lifecycle: no change-password, no breached or context-word check, recovery codes issued before 2026-12-09 stay in the old fast-hash form until regenerated (ASVS 6.2.2, 6.2.4, 6.1.2).
4. Weak live passwords (11 and 12 characters) and first-come passkey enrolment on the two accounts the owner chose, and a Registrar who can end any account (FP38 notes).
5. Refusals and hostile input are not logged, and the security log shares a database with the data (16.3.2, 16.4.3).

## Not covered

Row-level security (tier P), the live host and its headers, real email delivery, other browsers and devices, load, and what the public site does with the text it receives (the lead's lane).
