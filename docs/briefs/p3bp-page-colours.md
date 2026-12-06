# Page colours for department, programme and office pages (brief, slice 3bp)

**Objective.** Owner request 2026-12-06: "I want the colour picker which exists in the home page exactly to be in the head page and coordinator page dashboards, so they can give the colour they want for their page." A head of department, a coordinator or an office head edits their own page; they get the same five colour settings, with the same picker, as the home page.

**What changes.**
- A **Colours** group at the end of the page content of every department, programme and office record: Green, Yellow, Maroon, Background, Cards. Each has the swatch, the hex box, "Use the standard colour" and "Standard colour in use", because it is the same field component as the home page (`admin/ColourPicker`), now built by one shared helper (`collections/colourField.ts`).
- On the public page the chosen colours become CSS variables on a wrapper around the page body (`site/PageColours.tsx`), so every part of the page reads them. Nothing chosen: no wrapper, byte-identical markup.
- The menu bar and the footer are outside the wrapper and keep their usual colours. Said in the field's help text.
- Cards: page cards had a hard-coded `#fff`. They now read `var(--card)`, whose standard value is `#ffffff`, so default pages are pixel-identical (`Academics.module.css`, `Offices.module.css`, kit `Accordion`, `Tabs`).
- Offices are included because the service and campus pages are office records and the head of an office has the same dashboard.

**Not changed.** Who may edit the page (the Colours group sits inside `pageContent`, so it follows the same access as the rest of the page). The home page picker. Colour maths and validation (`governance/homePalette.ts`, `colourValidate`): only `#rrggbb` ever reaches the page.

**Paths.** `src/collections/{colourField,academics/pageColours,Departments,Programmes,officePageContent}.ts`, `src/globals/HomeContent/index.ts`, `src/site/PageColours.tsx`, `src/site/organisation/routes.tsx`, four CSS modules, `src/i18n/urWords.ts`, migration `20261206_173725_page_colours`, generated types and import map, tests.

**Risks.** A hard-coded colour on a page that ignores the variables (one area stays standard); a dark Background or Cards colour making dark text unreadable (help text says pick a light colour; not enforced); the old 5-minute page cache (already handled by the 3bm revalidation for departments, programmes and offices).

**Tests.** Unit: `coloursOf`, `pageColourStyle`, the wrapper (nothing chosen, bad values, background vs contents wrapper). Integration (real Postgres): all three collections store, read back and version the five colours; the validator is on every field; a bad draft value never reaches the page; cleared colours give no style. Browser (scratch database): the picker shows on a department's edit form; a published department with colours serves them as inline variables; header and footer colours unchanged.

**Gate.** CI green; the owner looks at a coloured department page and the edit form before it is announced to heads.
