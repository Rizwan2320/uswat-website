# Brief: the same sections on every department and programme page (A4-z34)

Written 2026-11-30 by agent 4 (lanes P4, P5), branch `p4/fixed-section-set`, stacked on `p4/hero-height-and-card-names` (PR #210, still open). The owner said: the DCST department page and the DCST programme page are the blueprint for a CMS dashboard that goes to every department, so every department page and every programme page must have the same layout, so each department can make the same changes. The owner then asked whether the master's, MPhil and PhD degrees belong on each department page or on pages of their own: on each department page (a section), as agreed on 29 November. "Go ahead."

**Measured before (dev server, scratch database, 2026-11-30).**
- Programme pages: all 51 have the same 11 sections as the DCST BS Computer Science page.
- Department pages: all 26 others have the same 11 sections as DCST, but 25 also show Contact and Sources (only when the profile has a source reference; DCST has none), and 16 show Postgraduate study (only when the department names such degrees). A section that is hidden when data is missing cannot be edited from a dashboard.

**Objective.**
1. One list of sections per template (`sectionSet.ts`), used by the page and by the menu. A department page always has: News, Overview, Programmes, Postgraduate, Laboratories, Research, Careers, Student life, Faculty, Alumni, Questions, Contact. A programme page always has: News, Overview, Why, Outcomes, Curriculum, Tracks, Careers, Alumni, Admission, Questions.
2. A section with no data shows one honest line ("The department has not listed its laboratories yet.") in place of a bare heading or nothing. No invented content.
3. Contact on every department page: the phones and e-mails the university's own page gives, or, where there are none, a line that says so and a link to the university's contact directory. DCST has no contact data in its profile and none is invented.
4. Postgraduate on every department page: the degrees with no programme page as cards; where every degree already has a programme page (Management and Commerce) a line that points to Programmes; otherwise a line that none has been added.

**Not done, on purpose.** Sources stays tied to a source reference: it states where the facts come from, so it is not a section a department fills in. No separate page for any MS, MPhil or PhD. No change to any other kind of page.

**Three in, two out (rule 9).** One small component (the empty line) and one list file. It removes five conditional menu rules and the hidden-section behaviour from the two templates.

**Paths touched.** NEW `academics/sectionSet.ts`; `RichDepartmentPage.tsx`, `RichDisciplinePage.tsx`, `Alumni.tsx`, `blocks.tsx`, `Academics.module.css`; NEW unit test. No routes, tokens or schema.

**Risks.** (1) A test that expects the old conditional menu. (2) A page grows taller by one short line per empty section. (3) The empty line must not read as a promise: it says what is missing, nothing about when it will arrive.

**Gate.** tsc, eslint, unit tests; the section audit on every department and programme page shows one identical list (plus Sources where a reference exists); axe, overflow and broken-image checks at 1366, 1024 and 390 px on a department with data, DCST, and a programme page. The lead merges after #210.
