# Statistics bar and head card, editable by the head (brief, slice 3br)

**Objective.** Owner request 2026-12-07, looking at the DCST page: (1) the statistics bar under the hero ("5 degree programmes, 4 years, 5 laboratories, 4 research areas") must be controlled from the Content Management System, so a head of department can change it, and the same on programme pages and in the dashboard; (2) the card with the head's photograph on the About band must be editable, photograph included, together with the complete description of the head as shown in the "Head of Department (HoD)" card (role tag, name, title, bullet list of qualifications).

**What the code did before.** `RichDepartmentPage` computed the four figures from the code profile (`programmes.length`, `durationText`, `labs.length`, `research.length`); `RichDisciplinePage` did the same from the study plan. The head came from `profile.team` in code (`profiles/dcst.ts`), with the photograph a file in `public/`. Neither had a field in the edit form.

**What changes.**
- A **Statistics bar** list (`pageContent.stats`) on departments and programmes: up to 5 rows of icon, figure and label, in the language being edited. Empty list: the page keeps today's computed figures, so a page nobody edited is byte-identical.
- A **Head of department card** group (`pageContent.headCard`) on departments: portrait (media library), name, role tag, title, qualifications (up to 8 bullet lines). Each part left empty falls back to the code profile's head. The one block feeds both places the head appears: the card in About and the "Head of Department (HoD)" card in the Faculty band.
- The dashboard's "parts filled" table counts the two new parts (department 14, programme 12) and says what an empty part shows.
- `seed:page-content` copies the current figures and the head's text into the new fields, so a head starts from what is live. The portrait stays a file in `public/` until the head uploads one (same rule as the other pictures).
- Draft Urdu for the new admin labels.

**Not changed.** Who may edit the page (both are inside `pageContent`, so they follow the same access as the rest of it). The layout and colours of the strip and the cards. Coordinator and faculty member cards (not asked; a possible next slice). The figures themselves: a head types them, and the record's own governance (source and verified before publishing) applies; nothing in code states a new fact.

**Paths.** `src/collections/{Departments,Programmes}.ts`, `src/collections/academics/{pageFields,profileToCms}.ts`, `src/governance/pageSections.ts`, `src/site/academics/{cmsContent,types,RichDepartmentPage,RichDisciplinePage}.ts(x)`, `src/i18n` (admin labels), migration, generated types, tests.

**Risks.** Table names over 63 characters for the new array tables and their version tables (set `dbName`); five stat cells not fitting the strip at 360 px; a head's photograph with no alt text or unknown permission appearing on a published page (the media rules already stop that at publish); a head putting an unsourced figure on the page (governance gate, not code).

**Tests.** Unit: stats and head-card merge (empty, partial, invalid icon, too many rows, photograph without a size), `describeParts` counts, seeding round trip. Integration (real Postgres): store, read back and version both parts on departments and programmes. Browser (scratch database): the edit forms show the parts; a published department with stats and a head card shows them on the public page, in the About card and the Faculty card; the page with nothing set is unchanged.

**Gate.** CI green; the owner looks at the edit form and the DCST page before it is announced to heads.
