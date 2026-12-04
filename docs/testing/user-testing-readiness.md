# Is the faculty portal ready for user testing? (FP-33, 2026-12-04)

**Short answer: yes, for a guided session with Sample data.** One full journey (invitation to published profile, article and access review) passes 40 of 40 steps on a production build, and four things a first-time person would have hit were fixed first. The limits below are real; tell testers about them before they start.

Evidence: `docs/evidence/FP33/results-fp33.md` (steps, defects, not-run list). This document is the practical side: what to hand over, what to say, what to watch.

## What is safe to hand to a tester
- Everything under `/portal`: sign-in (password or passkey), the first-time claim page, home, profile (including Urdu), publications, courses, CV (two layouts, print, Word), delegation, notices, security, articles, and the head's review pages. The Registrar pages: invite, departments, leave.
- Every portal page carries the Sample banner. Nothing here is the university's system and nothing is real data.
- Phone and desktop. No page scrolls sideways at 390 px (18 pages checked).

## What to tell testers first (read this out)
1. **It is a demonstration.** All names, departments and records are Sample. Do not type real personal details or a real password you use elsewhere.
2. **No email is sent.** Invitations and notices appear on screen only. Nobody will receive anything.
3. **A passkey belongs to one device.** If you sign in on a different device or browser profile, use email and password, then add a passkey there. Adding a second passkey on the same device says so in plain words.
4. **"Confirm it is you with your passkey first" is normal.** Deciding on an article, inviting someone and giving access need a passkey check from the last 10 minutes. It is not an error: go to Security, confirm, come back.
5. **Save your recovery codes** when the page shows them. They each work once.
6. **Looking up a publication by DOI or ORCID needs the internet** from the server. If it fails the page says so and you can type the work in by hand.
7. **After an article is decided, your working copy goes back to draft** on purpose. The approved text is kept separately.
8. **Wait for "Getting the editor ready…" to disappear** before typing in the article editor on a slow phone.

## Set-up before each session (owner or lead)
- Use a scratch or demo database, not the live Neon database (see below). Seed accounts with `portal-judge-seed.ts`; the password is the owner's `PORTAL_JUDGE_PASSWORD`, kept in a password manager, never in a chat or slide.
- Make sure the Physics head has a passkey and has confirmed within the last 10 minutes before a review scene.
- Reset between testers if you want a clean start (re-run the seed); a previous tester's articles and delegations stay otherwise.

## What to watch for while testers use it
- Where they hesitate before pressing a button, and what they read aloud as an error.
- Whether they find "My records" (profile, publications, courses, CV) without help.
- Whether they understand the 10-minute passkey check without being told.
- Anything on a phone that needs a second try.
Record what they say in their words; do not fix on the spot.

## Not run: do not promise these
| Not run | Why |
|---|---|
| Real phone, real authenticator, a second real device | Only virtual passkeys were available |
| Real email delivery (invitations, notices) | No sender is set up (SPF and DKIM needed first) |
| Screen readers, Firefox, Safari | Not available here; FP-31 checked the markup and keyboard only |
| Urdu on other devices' fonts | Only this machine's fonts |
| Successful DOI, ORCID or OpenAlex lookups | No internet in the test environment; OpenAlex also needs the owner's ORCID iD |
| The live site, the live Neon database, the live bridge to the public site | Out of bounds by rule; the bridge was tested against a stand-in that checks the signature |
| Many people at once, slow real networks | Not tested |

## Before pointing testers at the live deployment (owner and lead, not the FP agent)
1. Merge the open portal pull requests in order: #217, #231, #234, #237, #243, then the FP-33 one.
2. Tell the owner, then apply migrations 0019 to 0024 to live Neon.
3. Owner sets `PORTAL_BRIDGE_SECRET` (the same value in both Vercel projects) and `PORTAL_BRIDGE_SITE_URL`, then redeploys.
4. Clean up the six live test accounts that have free-text departments.
5. Owner confirms the 27 department names and the formal name for DCST.
6. Run the journey once on the live deployment and keep the result.
Until then, test on a local or preview deployment with the scratch database.

## Known limits (not defects)
- The public Articles pages and the public-site side of the bridge are the lead's work; approved text is queued and delivered, but it is only shown on the public site once the lead builds that.
- Registrar review of heads' own access is not built (a head is not on their own review list by design).
- A department rename is not built.
- What happens to data after a person leaves is not decided.
