# FP-26 results: local end-to-end demo walkthrough

Run 2026-11-29 on a local server and scratch database (Sample people, example.invalid). The live portal, the live databases and real email were not touched.

| Check | Result |
| --- | --- |
| Every persona (faculty, head, Registrar) opens every link in their menu | 200 with no error text; no HTTP 5xx |
| Pages a role does not hold (Registrar and department screens for faculty; Registrar screens for a head) | 404 |
| Head sees only their own department | pass |
| Registrar fallback in a department with no head | invite warns, person claims, Registrar sees the fallback tag, the other department's head does not, confirmation lets the person in, Registrar makes a Botany head |
| Phone width (390 px), home and profile for each role | no sideways scroll (after the fix below) |
| Browser console and page errors | none (expected 404 messages from deliberate requests are ignored) |
| Total | 56 of 56 |

Found and fixed: the profile page's fixed-details block overflowed a phone screen.

Not run: the live portal; real email; the leaver, publications-from-OpenAlex and delegation flows (covered by earlier runs, not repeated here).
