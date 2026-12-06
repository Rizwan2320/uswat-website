# FP-37 slice 2 results: hostile inputs, files, and the signed message to the public site (2026-12-06)

Brief `docs/briefs/fp37-portal-hardening.md`. Predictions `FP37-2a`, `FP37-2b` in `docs/predictions.md` (written before the runs). Script `scripts/inputs.mjs`, final results `results/inputs-run4.json` (runs 1 to 3 were stopped by faults in my own script: a wrong column name, a check that counted Next's own page-data script, a file smaller than the limit it was meant to exceed, and a test that signed one timestamped body and sent another). Production build of `main` at aead818, scratch Postgres, Chromium, Sample data only.

## Result in one paragraph
73 of 74 checks pass and 1 is recorded, not judged. Nothing a person types, imports or sends can run as script on a portal page, break out of an export, leave the portal as an unsafe link, overrun a limit, or make the public-site receiver do anything but answer an empty 404. No code change is needed.

| Group | Checks | Result |
| --- | --- | --- |
| A Spreadsheet formulas and export syntax | 4 | 54 exported CSV cells from 12 hostile works and a CSV import: none starts with `=` `+` `-` `@`, tab or return (also after the import round trip). BibTeX title cannot close its entry and open another; an RIS author cannot end a record early |
| B1 Work links | 10 | `javascript:` (4 spellings), `data:`, `vbscript:`, `//host`, credentials in the URL, `ftp:` all refused, nothing stored; the https link is kept |
| B2 Profile links | 6 | `javascript:`, `data:`, `//host`, a non-Scholar host in the Scholar link, credentials: all answer `invalid`, nothing stored |
| C Markup shown as text | 10 | script, image with `onerror`, frame, `javascript:` link, handler attribute, Markdown-style links in profile, interests, office, work, course and article fields. Nine pages (the faculty's six, the head's three review pages) show it as text: 0 dialogs, 0 scripts, 0 frames, 0 handlers, 0 `javascript:` links |
| D Text limits (server side) | 12 | title 501, venue 201, 101 authors, 200 KB title, 5 KB DOI, 1 MB bio, 500 interests, 10 KB course title, 3 MB article body, 1000 keywords, 99999-day grant, a nonsense cadence: all refused. Controls at the limit accepted (4 of 4 tried) |
| E Import files | 10 | control accepted; over 200,000 characters `size`; 501 CSV records capped at 500; binary and a 10,000-column header `format`; a 150 KB line, 50,000 nested braces and 20,000 RIS lines parse to nothing and store nothing; each answered in 13 to 155 ms |
| F Signed message to the public site | 21 | 18 of 18 bad shapes (tampered, stale, future, foreign signature, no headers, not JSON, array, wrong types, unknown work type, 201 works, 100 KB title, 500 KB body, `javascript:` work link and CV link, bad subject, unknown person) answer the same empty 404. Controls: a signed lookup and a signed message for an existing People page are accepted. An extra unknown field is ignored (200, nothing written) |
| F3 replay | 1 | The same signed message sent twice within five minutes is accepted twice (recorded) |

## Observations (none is a defect today)
1. **Replay within five minutes.** The signature covers the timestamp and the body, and the receiver accepts any correctly signed message younger than five minutes. The same message twice is harmless (it is idempotent). What was not run: an older message replayed after a newer one. The receiver does not compare `approvedAt`, so by reading the code an older message replayed in the five-minute window would put the older text back until the next send. It needs someone able to capture a signed request (TLS between the two Vercel projects), so I rate it low. A cheap fix is to ignore a message whose `approvedAt` is older than the last applied one. Candidate for slice 5 and the lead's call, because the receiver is on the site side.
2. **A 3 MB article body** is stopped by Next's own 1 MB action limit with HTTP 500 and an error digest, before our code runs. The form allows 20,000 characters, so a person cannot send it; only a hand-made request can.
3. **File type is decided by content, not by file name.** A BibTeX text named `run.exe` or `../../etc/passwd.bib` is imported as BibTeX. The name is never used as a path.
4. **The import limit counts characters (200,000), not bytes.** The page says "Up to 200 KB". For Urdu text, 200,000 characters can be about 400 KB; harmless, but the sentence is not exact.

## What this does not show (not run)
- What the public site's own pages do with these texts (the lead's templates; this run checked what the portal and the receiver let through, not how the site renders it).
- Outbound lookups to Crossref and OpenAlex: no internet from this machine. The host allow-list, redirect refusal, timeout and size cap in `publications/http.ts` are read, and are covered by existing unit tests, but not exercised against real servers here.
- A real browser file picker (the file arrives as text through the same action).
- Screen readers, other browsers, Node 24.
