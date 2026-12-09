# Programme coordinator and faculty member cards, editable by the head (brief, slice 3bs)

**Objective.** Owner "go ahead" (2026-12-08) to the follow-up named after slice 3br: the cards of the programme coordinators and of the faculty members on a department page are written in code, so only a developer can change a name, a photograph or a title. Let the head of department edit them in the CMS, as the head card already is (3br).

**What the code did before.** `profile.team` holds the head, the coordinators and the faculty members. `RichDepartmentPage` shows the coordinators under "Programme coordinators" and the members under "Faculty members"; `RichDisciplinePage` shows the coordinator of the programme in a small note (`coordinatorOf` reads `profile.team`). The CMS only changes the head (3br).

**What changes.**
- A **Team** list (`pageContent.team`) on departments: up to 24 rows of role (programme coordinator or faculty member), name, role tag, title, portrait (media library), up to 6 qualification lines, and for a coordinator the programmes they coordinate (a choice among the programmes of the department). Name, role tag and title are in the language being edited.
- When the list has rows it replaces the coordinators and members of the profile (the head is kept, and stays under "Head of department card"). Empty list: the page is unchanged.
- The programme page's coordinator note reads the same list: the department's CMS record is applied before the coordinator is looked up.
- The dashboard's "parts filled" table counts "Coordinators and faculty" (department 15 parts).
- `seed:page-content` copies today's coordinators and members. Their photographs stay files in `public/` until the head uploads one (same rule as 3br): a row whose name matches a person in the profile keeps that person's id and photograph.
- Draft Urdu for the new admin labels.

**Not changed.** Access rules (same group as the rest of page content); the head card; the layout of the cards; the people directory.

**Paths.** `src/collections/Departments.ts`, `src/collections/academics/{pageFields,profileToCms}.ts`, `src/governance/pageSections.ts`, `src/site/academics/{cmsContent,RichDisciplinePage}.tsx`, `src/site/organisation/routes.tsx`, `scripts/seed-page-content.ts`, `src/i18n`, migration, generated types, tests.

**Risks.** The programmes a coordinator leads are a relationship to programme records, so the page needs the id to slug map of the department's stored programmes (a programme with no record cannot be picked until it has one); a row that names a programme of another department (checked on save, tested); a head putting a person's photograph or qualifications on the page without consent (governance gate and media rules, not code); table names over 63 characters (set `dbName`).

**Tests.** Unit: team merge (empty, partial rows, replaces coordinators and members and keeps the head, the order, an unknown role, the programme choice resolved to slugs), `describeParts` count, seeding round trip. Integration (real Postgres): store, read back and version the list; limits of 24 rows and 6 lines; plain text only; the portrait goes through the publish guard; a programme of another department is refused. Browser (scratch database): the department page shows the edited coordinators and members; a programme page shows its coordinator from the list; a page with nothing set is unchanged.

**Gate.** CI green; the owner looks at one edited department page before it is announced to heads. Based on PR #295 (3br).
