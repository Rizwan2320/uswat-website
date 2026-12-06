# FP-37 slice 1 results: who may open what, and who may change what (2026-12-06)

Brief `docs/briefs/fp37-portal-hardening.md`. Predictions `FP37-1a`, `FP37-1b` in `docs/predictions.md` (written before the runs). Production build of `main` at aead818, scratch Postgres, stand-in public site, Chromium with virtual passkeys. Everything is Sample data; no email, no internet, no live system.

## Result in one paragraph
No one could read or change another person's records. 228 page-and-caller combinations were opened and 179 attacks were sent to all 39 portal actions: every attack was refused, no table changed, and no answer named the victim's data. Every refusal has a control (the rightful caller sends the same payload and succeeds), so a refusal is not a validation error in disguise. I found nothing to fix in this slice.

## 1a Pages: `scripts/authz-pages.mjs`, `results/authz-pages-run2.json` (run 1 identical)
Six callers (visitor, faculty of Physics, faculty of Botany who is Physics' delegate for Publications only, head of Physics, head of Botany, Registrar) against 38 pages, including article, review and Registrar pages for a named person, and `?for=` (acting for someone) on six pages. 161 cells had an expected answer written before the run; 67 were recorded without a verdict because the rules do not say (own pages for the Registrar, sign-in pages when signed in, and so on).

| Check | Result |
| --- | --- |
| A caller sees a page or a person's data they should not | 0 of 161 |
| Cells that differ from my table | 3, all errors in my table (below) |
| Other department's head on Physics people and articles | 404 on all of them |
| Delegate (Publications only) on the person's Publications | opens, with the banner "You are editing ... as their delegate until ..." |
| Same delegate on Profile and Courses `?for=` | 404 |
| Same delegate on Security, CV, Delegation `?for=` | ignores `for`, shows the delegate's own page (text identical to the page without `for`) |
| Author opens the review page for her own change, a head opens the author's edit page | 404 both |
| Not signed in | sign-in page on every signed-in page |

The 3 differences: heads open `/portal/registrar/invite` (the invitation page for their own department, FP-34, ADR-0036: the department list showed only Physics for one head and only Botany for the other); the delegate's Delegation page names the grantor because it lists access received.

## 1b Actions: `scripts/authz-actions.mjs`, `results/authz-actions-run3.json`
The build's `server-reference-manifest.json` names all 39 portal actions (the 40th and 41st entries are Payload's). The script POSTs `Next-Action: <id>` with each caller's cookies, as the browser does, carrying the victim's ids, then compares a checksum of 29 tables before and after.

| Check | Result |
| --- | --- |
| Actions attacked | 39 of 39 |
| Attacks (action x caller x way) | 179, all refused, 0 tables changed, 0 answers naming the victim's data |
| Controls (rightful caller, same payload) | 18 of 18 accepted |
| What an outsider is told | a short code: `session`, `unavailable`, `nothing`, `invalid`, `gone`. No stack, no record id, no name |
| Acting for someone without a grant | `session`, the same answer as not being signed in (no hint that the person exists) |

Ways covered: another person's work, article, course, grant, profile change, invitation and account; acting for a person with no grant, with a grant for another section, or as a visitor; self-approval of an article or profile; a head of another department deciding, activating or inviting; fixed fields, leaving and department roles by everyone but the Registrar.

## What this does not show (not run)
- `submitAccessReview`: a positive control needs a chair with an open review; the refusals came back before any validation (`unavailable`), the accepted path is not run here.
- `submitProfile`, `withdrawProfile`, `publishProfile`, `saveCadence` take no record id and only act on the caller's own account, so only the visitor refusal was tried.
- A delegation that has expired or been revoked, and a revoked session, on the next request (slice 3).
- The Registrar as fallback for a department with no head (the pages show empty lists here; the action was not driven for that case).
- The signed bridge routes `/api/portal/*` and the sign-in routes `/portal-api/auth/*` (slices 2 and 3).
- Row-level security (tier P, not built), real devices, the live deployment, Node 24 (this machine runs 22).
- Two runs of the page matrix and one clean run of the action matrix; one start of the action run stopped before the attacks and was not investigated.

## Corrections to what I expected (kept so the next table is better)
Heads use the invitation page that sits under `/portal/registrar/`; a name on a page is not proof of a leak when the page lists access received. The article decision payload key is `articleId`, a course year is a number, and the sample lookup needs an approved ORCID iD.
