# FP-31 results: accessibility pass over the faculty portal (2026-12-03)

Production build, seeded Sample data, virtual passkeys, local database. Nothing touched the live portal. axe-core 4.10.2 was installed outside the repository (no dependency added).

## What was checked
- **axe-core** (WCAG 2.0/2.1 A and AA rules plus best practice) on **29 pages** as the role that can open each (4 visitor, 11 faculty, 7 head, 7 Registrar), at 1280 and 390 px: 58 page-views.
- **Contrast axe could not decide** (text beside the crest image, 171 nodes): worked out by hand from the computed colours (large text 3:1, other text 4.5:1).
- **Reflow:** the page must not need sideways scroll at 320 px wide.
- **Keyboard:** Tab through sign-in, the article editor, article review, the access review and the Registrar's invitation (88 stops in the final run); each stop must show a focus ring, and the ring must be at least 3:1 against what is behind it (WCAG 1.4.11).
- **Motion:** the stylesheet was read: the sunrise animation is inside `prefers-reduced-motion: no-preference`; the tile and header transitions have a `reduce` override. The 150 ms border-colour fade on form fields has none (it moves nothing).

## Before and after
| | Before | After |
|---|---|---|
| axe violations | 1 kind (`region`, moderate) on 58 of 58 page-views | 0 on 58 of 58 |
| Contrast worked out by hand | not done | 171 node-checks, 0 failing, 0 undetermined |
| Reflow at 320 px | not measured | 0 of 29 pages overflow |
| Focus ring under 3:1 | 10 stops in the editor (gold, 1.74 to 1.82) | 0 |

Files: `results/a11y-before.json` (first run), `results/a11y-after.json` (final run), `results/a11y-focus-rerun-after-fix.json` (keyboard rerun with screenshots), `shots/focus-*.png`. **Slip:** my keyboard rerun overwrote the JSON of the "before" keyboard run, so the before numbers for focus rings (10 weak stops, ratios 1.74 and 1.82) are from the printed output of that run, which is quoted here, not from a kept file.

## Fixed (portal lane only)
1. **Sample banner outside every landmark** (`region`, all pages): the `div role="note"` became a `section` with an accessible name ("Notice about this sample portal"); the visible text is unchanged. Unit test renders the layout and checks it.
2. **Faint focus ring on the editor tabs and toolbar** (gold on white, 1.8:1; found by my ring-contrast measurement, not by axe): forest ring on the white buttons; on the tabs the ring is drawn inside, because the pill clips an outside one; on the selected (forest) tab it is gold (8:1 against forest). Unit test: gold may be a focus colour only on the utility bar, the selected tab and the skip link; it fails on the old rule (checked by putting the old CSS back).

## Not fixed, not found, not run
- **No finding was left open** in what was reached. But: `/portal/pending` and `/portal/review/[id]` could not be reached (no waiting account that can sign in, no publication claim in the seed); error states other than those the seed produces; the printed CV; Urdu (the portal is English only).
- **The order of Tab stops was not checked.** The script counts and measures stops; it does not record order. I have not read the order on any page.
- **No person with a screen reader or a keyboard-only habit has used it.** axe finds about a third of real problems at best; this is a floor, not a statement that the portal is accessible.
- Heading levels, link purpose and the quality of labels are only as good as axe's rules; I did not read each page's headings by eye.
- Gold (`#f2b705`) as a background with dark text (the Sign out button) is fine (the hand check passed); gold used as a ring on a light background is now guarded. Tokens were not edited.
- The keyboard walk runs on desktop width only.
