# Slice 3be: a draft record for every built page

**Lane:** P3 (seed script, one catalogue module, tests). No schema change, no migration, no change to access rules.
**Asked by the owner (2026-12-03):** the account dropdowns must list all the pages on his list: 27 departments, 51 programmes, the offices and the other pages. He chose "create all of them now as drafts".

## Why
The built pages are code (`src/site/academics`, `src/site/offices`). The dropdowns list CMS records, and no database holds a record for each page (Neon `main`: 8 Sample departments and 2 blank drafts). A page with no record cannot be chosen.

## Changes
1. `src/site/builtPages.ts`: one catalogue. Department names are the owner's list word for word; programme and office names come from the code profiles.
2. `scripts/seed-built-pages.ts` and `pnpm seed:built-pages` (`--dry` writes nothing): creates the missing records as drafts, departments first, then programmes linked to their department, then offices. Found by slug, so a re-run creates nothing and never overwrites an edit. Local database only, through the existing `assertLocalDatabase`, so it is not a way around the guard.
3. Tests: catalogue consistency (counts, names, links), and the runner on a real database (dry run, drafts only, owner offices, idempotent, edit kept).

## Not in scope, said plainly
- Core pages, the three campuses, the single pages (Open Day, 2nd Convocation, Red Crescent Building, Ecological Risk Assessment group) and the list pages (News, Notices, Events, Jobs, Tenders, People) are code routes with no CMS record, so this script cannot create records for them and a contributor cannot be assigned them. News, notices, events, jobs and tenders can be assigned item by item once items exist.
- The owner counted 30 offices; the code has 29 (27 office profiles, the library and the quality enhancement cell).
- Drafts have no source URL. Publishing still needs one (rule 3). Nothing here is published.
- The 8 Sample departments stay, so some names appear twice in a dropdown until the owner removes the Samples.
- The script cannot run against Neon from this repo by design. Update 2026-12-04: the owner chose a confirmed one-off run through the Vercel build, drafts only (ADR-0035): `SEED_BUILT_PAGES=dry|true` plus `SEED_BUILT_PAGES_CONFIRM_HOST` equal to the direct database host, then removed after the run.
