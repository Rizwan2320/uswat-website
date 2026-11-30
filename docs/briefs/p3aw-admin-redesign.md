# P3 slice 3aw: admin redesign, part 1 (colours, menu, top bar, dashboard)

**Branch:** `p3/admin-redesign-3aw`, stacked on `p3/accounts-and-landing-3av` (PR #202). **Lane:** `src/app/(payload)/custom.scss`, `src/admin/**`, `admin.components` in `payload.config.ts`, tests. **Not touched:** `src/design/**` (the public site's tokens), `src/app/(site)/**`, schema, access rules. No migration, no new dependency.

## Objective
The owner supplied a mockup of the admin dashboard and three colours. Make the admin look like it: a navy menu with the crest and "UOS / University of Swat", a white top bar, a welcome band with the campus photo, four stat tiles, and gold buttons and highlights on an ivory page. This is part 1: the shared look, and the dashboard. Lists, edit forms and the remaining screens follow as parts 2 and 3 once part 1 is accepted.

## Owner's colours (2026-11-29)
Navy `#0B2545` (background), `#13315C` (cards and sections), gold `#F2B705` (buttons and highlights), ivory `#FAF7F0` (page). These replace the forest-green admin look of slice 3u **in the admin only**. The public website keeps its own tokens.

## How
1. One new file, `src/admin/tokens.scss`, holds the four values and the tints derived from them as `--adm-*` variables. No other hex code is added; Payload's own `--color-*` and `--theme-*` variables are remapped to them in `custom.scss` (the same approach as 3u). The stray-colour guard scans `.css`, `.ts` and `.tsx`, so it does not see `.scss`; I keep to the spirit of it by having one place for the values.
2. **Menu:** Payload's own menu, restyled navy (not replaced), so groups, permissions and the role-based hiding keep working. A small `NavBrand` block at its top shows the crest and name.
3. **Top bar:** restyled; Back and Sign out stay. The mockup's global search, notification bell and apps grid are **not built**: they are features that do not exist yet, and the bell's "3" in the mockup would be an invented number. Listed as open. Account and Sign out are in the top bar, so the menu's own foot controls are hidden on wide screens.
4. **Dashboard:** a welcome band (owner's campus-sunset photo already in the repo, `public/images/hero/hero-6-campus-sunset.jpg`, under a navy fade so text stays readable), then four stat tiles built from the numbers the dashboard already computes. Cards, lists and tables are restyled. Wording and behaviour stay as they are.
5. **Revised after the owner's review (2026-11-30):** the mockup's tiles are white, so the four count tiles and all cards are white on ivory with navy text; `#13315C` is the menu's active row and the foot of the menu. The menu matches the mockup: a Dashboard row, then one icon row per section (Collections, Globals, Content, Administration, Academics, Directory, Admissions, Announcements, Organisation) that opens to its pages; the campus photo, faded, and the mockup's own two words "Knowledge / Our Strength" at the foot. The platform admin's role description (the strip on every screen) is a designed card: icon, bold line, one sentence, on white. The top bar shows an initials avatar and the name beside Sign out.
6. Menu behaviour (`NavHome`): the first time someone opens the admin in a browser, sections they are not inside are folded; whatever page they are on, the section holding it is opened. It only presses Payload's own section buttons, so Payload saves the state; any section can be opened or closed by hand.

## Must keep working
Every role's dashboard and its tests, Urdu right-to-left (no sideways scroll), phone width (menu drawer), keyboard focus rings, the role-based menu hiding, the 3av account boards. The public pages must not change (visual baselines pass unchanged).

## Risks
1. Contrast: gold on ivory fails 4.5:1 as text, so gold is used for fills, borders and highlights, with navy text on it, never gold text on ivory (checked by a unit test).
2. Payload's internal class names drift between versions; every rule is checked in a browser on the production build.
3. Dark mode: the admin is light only (owner decision 2026-11-20); unchanged.
4. Several existing tests assert the forest-green look (`admin-look.e2e.spec.ts`); they are updated to the new colours, not loosened.

## Gate
Typecheck, lint, unit, integration, browser specs, axe with 0 serious or critical on sign-in, dashboard (each desk), a list and an edit screen; screenshots at 1440 px and 390 px kept in `docs/evidence/3aw-admin-redesign/`.

## Open
The search box, bell and apps grid in the mockup; parts 2 and 3 (lists, edit forms, remaining screens); (Resolved: tiles are white.)
