# FP-30 results: chair quarterly access review (2026-12-02 to 2026-12-03)

All local, all Sample. Nothing touched the live portal, the live database or the public site. Migration 0024 is **not** applied anywhere but scratch databases.

## What was run
- **Unit (15 new):** quarter edges in Pakistan time (31 December 23:30 is Q4, 1 January 00:30 is next year's Q1 although it is still 31 December in UTC; the first and last millisecond of every quarter), labels and dates, the answer-sheet rules (missing, unknown, repeated, the head themself, reason length, control characters, extra fields), and the order of checks in the service ("already" first; a bad sheet or a stale proof never reaches the store). Whole unit suite: 1,614 pass (with the CI environment set; two env tests need it).
- **Integration, fresh database (13 new, 313 in the identity suite):** own department only; the head, people who left, and other departments are not listed; delegations counted only while open and not expired; only successful sign-ins; every passkey; the snapshot does not change when the person changes or is removed later; a second review in the same quarter is refused and the next quarter is open; three sends at once leave one review; the sheet must match the list one for one; a head cannot answer for another department's people; a head with nobody else can send an empty review; the records are append-only (update and delete refused, also after the person's account is deleted); database checks (flag needs a reason, keep has none, quarter format, flagged not above people); the Registrar sees done and flagged and nobody else does; "due" is true only for an active head until done. The existing migration test (up, down, up) passes with 0024.
- **By hand:** after the down script no table, function or trigger is left; the up script twice changes nothing (single transaction on a scratch database).
- **Browser walk (`scripts/walk.mjs`, `results/walk.json`, `shots/`):** 24 of 24 on a production build, run twice (the second after a CSS fix), four virtual passkeys. Home tile and due line; list of three people (not the head, not the one who left); the facts shown; Send off until every person is answered and every flag has a reason; stale passkey proof shown and Send off; sent, shown as done with name and counts; due line gone; stored (1 review, 3 items); a non-head gets "not found"; a visitor goes to sign-in; Registrar sees Physics done and Botany not done, the flagged person with the reason, and "not found" for non-Registrars; another head sees only their own department; no sideways scroll at 390 px; no console errors.
- tsc and eslint clean (0 errors; the 13 warnings are in other files).

## Found on the way
- My first hand check of the down script ran outside a transaction, so `SET LOCAL` did nothing and the tables went into the `public` schema of the scratch database. Redone with `psql -1`; the scratch objects were dropped.
- The reason box ran past its card on a phone (missing `box-sizing`). The sideways-scroll check did not catch it because the overflow was inside the card; I saw it in the screenshot. Fixed, re-run.
- A literal U+2028 in my own regex made the file fail to parse; escaped.

## Not run / not covered
- Not applied to the live database (go-live order: 0019 to 0024, owner told first). Not run against the live portal.
- Two heads of one department at the same moment (the unique key makes it safe, but it is not tested); a department whose head is also listed as a person in another department.
- A real passkey on a real device; the Urdu interface (this page is English only, like the rest of the portal's Registrar screens); screen-reader use (labels and a legend are in place, not tested with one); a late-review reminder or any email (out of scope).
- The 12-minute judge script now has an optional scene 4b for this; scene 4b was followed in this walk, not timed by a person.
