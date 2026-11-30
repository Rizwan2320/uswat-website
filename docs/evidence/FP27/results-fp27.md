# FP-27 results: faculty articles (portal side)

Run 2026-11-30 on a local server and scratch databases (Sample people, example.invalid). The live portal, the live databases, the public site and real email were not touched. The public site was replaced by a local stand-in (`scripts/fake-site.mjs`) that checks the HMAC signature on its own.

| Check | Result |
| --- | --- |
| Unit tests (`articles.unit.spec.ts`): rules at both edges of every limit, slug, message round trip and refusals, author and decider services on an in-memory store, send step | 25 of 25 |
| Integration tests on a fresh PostgreSQL database (17 article tests plus migration 0022 up, down, up) | pass; whole identity suite 309 of 309 with the unit file |
| Browser walk-through (`scripts/walk.mjs`, `results/fp27-walk.json`) | 37 of 37 on the third run (35 of 37, then 36 of 37 on the earlier runs; see below) |
| Production build | passes; the four article routes are listed |
| tsc, eslint on the new files | clean (0 errors) |

What the browser run covers: an author with a linked page writes an article; a too-short body is saved as a draft and refused for review with words; a finished one is sent and the Physics reviewer gets one notice; the author can take it back; a Chemistry reviewer sees an empty queue and a 404 on the article; the Physics reviewer reads it, is refused an empty note, returns it with a note; the author sees the note, edits and sends again; approval puts one signed `publish` message on the stand-in site with the right slug, author, department and text; editing a published article leaves the public copy unchanged; taking it down sends one signed `unpublish`; with the site answering 503 the approval stands, the author sees "The website did not accept it yet" and a Send again button that works once the site is back; a department with no reviewer sends its article to the Registrar, marked as fallback, and the fallback is logged; an Urdu article reads right to left and gets an ASCII address; phone width (390 px) has no sideways scroll on the list, the editor, the new form, the review list and the review page.

Found and fixed during this work:
- A reviewer whose account had left was still treated as a reviewer by the database layer (integration test). The store now requires an active decider.
- A long unbroken title made the reviewer's page 1092 px wide on a phone (browser run). Titles now wrap anywhere.
- The Records menu was highlighted on the review list as well as Duties.

Open and honest:
- One hydration warning appeared in the browser console in one of three runs (on an article page, right after I had edited files while the dev server was running). It did not repeat in the other two runs and I could not reproduce it, so I do not call it fixed.
- Freshness of the passkey (the 10-minute rule) was refreshed in the scratch database during the walk instead of waiting; the rule itself is covered by unit and integration tests (a stale session is refused for a decision and for taking an article down).
- The review rows of a never-published draft are removed if the author deletes that draft (ADR-0032 note d).

Not run: the real public site (the lead builds the Articles collection and the receiver from `docs/handoff/articles-lead-spec.md`); the live portal database (migration 0022 is not applied anywhere but scratch databases); real email; a long-lived dev server soak.
