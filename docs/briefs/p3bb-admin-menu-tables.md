# Slice 3bb: the admin side menu, the + buttons, wide lists, the Back bar

**Lane:** P3 admin shell styles (`apps/web/src/admin/**`), one new e2e spec. No schema, token or route change.
**Asked by the owner (2026-12-02, three screenshots):**
1. The dashboard menu is frozen: nothing in it works. It should also be hideable.
2. Why do the dashboard cards have a vertical yellow circle around the + sign?
3. Lists with many columns (Special days) show only some of them and cannot be scrolled sideways. The Back button should stay in view when the page scrolls.

## What the browser showed (production build, 1366 x 768, signed in as platform admin)
1. The `<aside class="nav">` has the `inert` attribute: nothing in it can be clicked, focused or scrolled. Payload closes its menu on load on any screen up to 1440 px wide (`useNav`, large breakpoint), and an inert menu is what "closed" means. Slice 3aw/3ay kept the menu on screen from 1025 px with CSS and hid the button that reopens it, so on a laptop-sized screen the menu is visible but dead. Above 1440 px it works, which is why this was not seen earlier.
2. `.card__actions .btn { border-color: gold }` (slice 3aw) put a gold border on Payload's tall + button.
3. `.table { overflow: hidden }` (slice 3ax, for rounded corners) clips columns that do not fit, with no scroll bar. Even with a scroll bar, it would sit at the foot of a long list, out of sight.
4. The top bar is `position: static`.

## Changes
- The menu is opened again on screens 1025 px and wider, unless the person hid it. A menu button in the top bar hides and shows it; the choice is kept in this browser (`localStorage`, wrapped for blocked storage) and applied before the first paint (a one-line script) so it does not flash. When hidden the crest and name move to the top bar and the page uses the full width. Phones and narrow tablets keep Payload's own drawer and button.
- The + button is Payload's own round button again.
- Lists scroll sideways inside their card; the card is at most the screen height less the bars, so the scroll bar is always in view; column headings stay at the top.
- The top bar (Back, name, Sign out) is sticky.

## Risks
- Reopening a menu Payload just closed could fight Payload's own effects (resize across a breakpoint). It reopens only when wide, not hidden, and closed, so it settles in one step; checked by resizing in the e2e spec.
- A list card with its own max-height is a second scroll area inside the page. Accepted: the alternative (one long page) hides the sideways scroll bar, which is the reported problem.
- Urdu: two new button labels are drafts for a native reader.

## Tests and gate
Unit: the saved-choice rule and the boot line. E2E (`tests/e2e/admin-shell.e2e.spec.ts`, in the CI list): at 1366 x 768 the menu is not inert, a section opens and closes, the last section can be reached by scrolling the menu; hide persists across a reload and show brings it back; the + button has no gold border; a list card scrolls inside the screen and the Back bar stays at the top after scrolling. Gate: tsc, lint, unit, the new spec three times, the existing admin specs, CI green.
