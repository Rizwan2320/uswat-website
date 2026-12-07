# FP-37 slice 4 results: accessibility and speed (2026-12-07)

Brief `docs/briefs/fp37-portal-hardening.md`. Predictions `FP37-4a` and `FP37-4b` in `docs/predictions.md` (written before the runs, actuals filled in after). Scripts `scripts/a11y-1366.mjs` (derived from FP-31's walker) and `scripts/speed.mjs`; results `results/a11y-1366-run2.json`, `results/speed-run1.json`, `results/lighthouse-run1.json`. `a11y-1366-run1.json` is kept: same run with two script faults (a wrong selector for the "Edit this work" control, and the public-page panel looked for on the home page instead of the publications page). Production build of the branch, scratch Postgres, Sample data, Chromium, axe-core 4.x, Lighthouse 12. No portal code was changed in this slice.

## Result in one paragraph
Accessibility is clean on everything reached: 39 distinct pages and states, 80 page-views at 1366 and 390 px, 0 axe violations, 0 overflows at 320 px, 219 contrast checks worked out by hand with 0 failing, and 8 keyboard flows with every stop showing a focus ring. Server speed is far inside the budget (TTFB 9 to 58 ms median, 73 ms worst p95, on one machine). One real finding: under Lighthouse's slow-4G mobile simulation, Largest Contentful Paint is 2.5 to 3.2 s, over the 2.5 s budget on all five pages tested, and the delay is the web fonts, which come from the root layout (the lead's lane).

## Accessibility
| Check | Result |
| --- | --- |
| axe-core (WCAG 2.0/2.1 A and AA, best practice) | 0 violations on 80 page-views: 39 pages and states at 1366 and 390 px, for visitor, faculty, head and Registrar |
| Colour contrast | axe leaves text on some backgrounds "incomplete" (78 items); all were worked out by hand: 219 node checks, 0 failing, 0 undetermined |
| Reflow at 320 px | 0 pages overflow sideways, including publications with works in every list |
| Keyboard (Tab order, visible ring at 3:1 or better) | sign-in 8 stops, article editor 30, article review 21, access review 12, Registrar invite 17, publications 47, security 15, delegation 15; 0 stops without a ring, 0 hidden stops, 0 rings under 3:1, no trap |
| Messages a screen reader would be told | add or find works: `role=status`; DOI not found: `role=alert`; public page panel after a press: `role=status`; refused grant: `role=alert`. An invalid DOI is shown as a field error tied to the field (`aria-invalid`, `aria-describedby`): read when the field is focused, not announced when it appears |

New states beyond FP-31 (11): publications with the DOI, file and ORCID panels open; a DOI error shown; an invalid DOI; works found and waiting for review; a typed work added; a work card opened for editing; the public page panel after a press (the account was linked to a Sample People page for this); a refused delegation grant (no part chosen); article history.

## Speed
Plain HTTP requests carrying the person's own cookie, time until the response headers arrive (TTFB), one cold request then 30 in a row. One machine, scratch database on the same machine, no network, so these are a floor, not what a deployed site will show.

| Who | Page | Size | Cold ms | Warm median ms | Warm p95 ms | Warm max ms |
| --- | --- | --- | --- | --- | --- | --- |
| visitor | sign-in | 31 KB | 50 | 9 | 15 | 23 |
| faculty | home | 35 KB | 20 | 16 | 19 | 22 |
| faculty | profile | 18 KB | 15 | 13 | 17 | 19 |
| faculty | publications | 17 KB | 22 | 17 | 23 | 24 |
| faculty | courses | 15 KB | 17 | 16 | 22 | 36 |
| faculty | articles list | 18 KB | 23 | 17 | 37 | 43 |
| faculty | article editor | 21 KB | 23 | 19 | 31 | 45 |
| faculty | security | 16 KB | 17 | 15 | 23 | 25 |
| faculty | delegation | 15 KB | 25 | 15 | 27 | 56 |
| faculty | notifications | 17 KB | 25 | 16 | 21 | 24 |
| head | my department | 16 KB | 16 | 15 | 20 | 22 |
| head | access review | 17 KB | 20 | 18 | 51 | 54 |
| registrar | registrar | 16 KB | 17 | 15 | 18 | 19 |
| registrar | departments | 52 KB | 81 | 58 | 73 | 79 |

Lighthouse 12, mobile emulation with simulated 4x CPU and slow 4G, signed in with the same cookies (all five stayed on their page):

| Page | Perf | A11y | Best practice | FCP s | LCP s | TBT ms | CLS | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| sign-in | 94 | 100 | 100 | 1.98 | 2.60 | 132 | 0.015 | 405 KB |
| home | 94 | 100 | 100 | 1.67 | 2.99 | 45 | 0.002 | 383 KB |
| publications | 92 | 100 | 100 | 1.83 | 3.16 | 58 | 0.053 | 404 KB |
| article editor | 95 | 100 | 100 | 1.82 | 2.51 | 105 | 0.056 | 406 KB |
| Registrar departments | 95 | 100 | 100 | 1.67 | 2.72 | 105 | 0.016 | 377 KB |

## Observations
1. **LCP is over 2.5 s on all five pages under the slow-4G simulation (low to medium; lead's lane).** The LCP element is text (a heading or paragraph), the server answers in under 80 ms, and 2.5 to 2.7 s of the LCP is "render delay" while the two web fonts (Playfair Display 38 KB, Lato 24 and 23 KB) are fetched and applied. That is the likely cause; I did not test a fix. A fix would be in the root layout font setup (for example a fallback font matched in size, or preloading only the weight used above the fold), which is the lead's lane, so I did not touch it. The same 405 KB of script and fonts loads on every portal page; Lighthouse also lists about 29 KB of unused script.
2. **A field error is not announced when it appears.** Messages from actions are in live regions; the invalid-DOI field error is tied to its field and read on focus. Fine for keyboard and screen-reader use if focus is on the field, which it is after pressing "Look up"; not checked with a screen reader.
3. **Speed numbers say little about the deployed site.** Real latency to Neon, cold functions and the network are not in them.

## What this does not show (not run)
- A person using a screen reader, a real phone or tablet, other browsers, Urdu (right-to-left) layout.
- Pages that need data the seed does not produce: `/portal/pending`, `/portal/review/[id]`, and error and empty states other than those listed.
- INP and real-user metrics: a Lighthouse page load does not measure INP. TBT is the nearest figure.
- Load: k6 is not installed here and the brief says only if present, so no load run. The only repeated-request figure is 30 in a row per page.
- Deployed site, CDN, Neon latency, cold starts on Vercel.
