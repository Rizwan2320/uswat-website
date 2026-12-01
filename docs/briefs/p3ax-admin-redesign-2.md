# P3 slice 3ax: admin redesign, parts 2 and 3 (lists, edit forms, sign-in, account, media)

**Branch:** `p3/admin-redesign-3ax`, stacked on `p3/admin-redesign-3aw` (PR #209). **Lane:** `src/admin/**`, `src/app/(payload)/custom.scss`, tests. **Not touched:** public site tokens and pages, schema, access rules. No migration, no new dependency.

## Objective
Part 1 (3aw) gave the admin the owner's navy / gold / ivory look on the menu, top bar and dashboards. The owner said "go ahead" with the rest: make every other screen match, using the same rules (white cards on ivory, navy text, gold only as a button fill, navy outline for focus).

## Scope
1. **Lists** (any collection): gold "Create New" pill, white search and filter card, white table with a navy header row and gold-wash row hover, white pills, navy tabs for All Media / By Folder.
2. **Edit screens:** serif navy title, navy pill for the open tab, white status strip, white inputs with a clear border and a navy focus outline, navy labels, tinted group and collapsible headers, secondary buttons outlined navy.
3. **Status and approval bar** (`workflow-bar`): white card with a navy edge; gold wash while waiting for someone; the one action that moves the page on is gold.
4. **Sign-in:** white card centred on ivory (the Login button was already gold).
5. **Account, media, other screens:** the grey boxes (email and password box, language switch, "who this account is for") are white cards.
6. **Menu foot** flows below the links instead of sitting under them (it overlapped links when several sections were open); **menu fold** fixes from 3aw (current section opens; folds saved one at a time).
7. **Phone:** the header row wraps so a long page title cannot push the language and account buttons off screen.

## Not changed
Wording, behaviour, permissions, tests' expectations. Payload's own markup is restyled only.

## Risks
1. Payload's class names drift between versions: every rule was checked in a browser on the screens above.
2. Contrast: no new colours; every pair used is one the 3aw contrast test already covers (navy on white / ivory / gold, ivory on navy). Gold is never text.
3. Right to left: logical properties only; checked in Urdu at 1440 px and 390 px.
4. Payload's mobile header is cramped at 390 px (breadcrumb close to the crest); not redesigned here.

## Gate
Type check, lint, unit, integration, the CI browser list, axe on sign-in, a list, an edit screen, account and media with 0 new serious or critical, screenshots in `docs/evidence/3ax-admin-redesign-2/`.

## Open
Search box, bell and apps grid from the mockup (no such features); Payload's own screens not visited yet (version history, API view, bulk upload drawer, folders, 404 and unauthorised).
