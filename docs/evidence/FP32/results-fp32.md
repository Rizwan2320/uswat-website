# FP-32 results: small hardening of the editor and the review forms

Everything here ran against a local production build (`next build` and `next start`), a scratch Postgres database made by `portal-judge-seed.ts`, Chromium with a virtual passkey, and a stand-in public site. All data is Sample. Predictions and their differences are in `docs/predictions.md` (FP32-a, FP32-b).

## 1. The fault: typing before the page is ready

React keeps text typed into a field before the page is hydrated on screen but does not know about it. The checklist, autosave and the Send button then work from the old text, and sometimes React resets the field.

Test (`scripts/race.mjs`): open the editor with the CPU slowed 6 times, a slow 4G network and no cache; start typing the instant the HTML arrives (title with `fill`, summary typed key by key); after the page is ready, compare the screen, the checklist and the database (4.5 s later).

| 20 loads | Typed before ready | Wrong text on screen | Checklist blind to the text | Not autosaved |
|---|---|---|---|---|
| Before the fix | 20 | 3 (title reset to the old one) | 17 | 20 |
| After the fix | 0 | 0 | 0 | 0 |

A first version of the test compared only the text on screen and showed 0 failures; the database still held the old text, so I added the checklist and autosave measures (`race-before-text-only.json` is that first run, kept because it shows why a screen-only test is not enough).

Fix: `modules/portal/useHydrated.ts` (`useSyncExternalStore`, no effect). The editor's fields and both buttons, and the access-review answers and Send button, are disabled in the HTML the server sends and until React is ready. The editor says "Getting the editor ready…" meanwhile, hidden when scripting is off, where a note says the editor needs JavaScript. The `data-ready` marker the walks wait for now comes from the same signal. The decision form and the comment form need a click to open, so they cannot be typed into early and were left alone.

Unit test `tests/unit/portal/hydrationLock.unit.spec.ts` (5 tests) renders the server HTML and checks all of the above.

## 2. An Urdu article through the whole flow

`scripts/urdu-walk.mjs`: write (with a heading, bold, a link, a list, a quote and Latin text inside Urdu), preview, send; the head comments (one Urdu, one English) and asks for changes; the author sees the comments, edits and sends again; the head sees "What changed"; the history. Screenshots at 1280 and 390 wide in `shots/before-*` and `shots/after-*`; checks by computed style that Urdu elements are right-to-left and start at the right edge, and that nothing scrolls sideways.

Defects found by looking, and fixed:

1. English or mixed text in a reviewer comment (and a returned note, and the history note) was laid out right-to-left, so "Please check the spelling of this line." showed its full stop at the left. Now `dir="auto"` on those texts and on the comment and note boxes; the English label is isolated.
2. The returned note and the editor outline were not right-to-left. The outline now takes the article's direction.
3. Urdu text was small beside English text with tight lines. Paragraphs, list items, fields and the article body in Urdu are set at 1.15 times with line height 1.9.

Checks: the first run passed 12 of 23, but several failures were my checker's own faults (it judged inline marks by their position in the line, and expected removed words from an edit that only added words); I fixed the checker, then the code. After: 24 of 24, no console errors, no sideways overflow at phone width. The word comparison itself was already correct and marks read clearly.

Limits: I did not check the Urdu on a Windows, Mac or phone system font; the screenshots use the fonts of this machine. The public site's rendering of Urdu is the lead's.

## 3. Nothing else broke

- Unit tests: 121 files, 1623 tests passed. Type-check clean. Lint: 0 errors.
- The chair access review walk (FP-30, uses the changed form) passed 24 of 24 again (`results/fp30-walk-rerun.json`).
