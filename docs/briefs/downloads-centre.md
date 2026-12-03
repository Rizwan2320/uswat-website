# Downloads centre (brief)

**Objective.** A visitor finds the form, rule, policy or manual they need in seconds: type a few words (English or Urdu), or pick a group. Owner request, item 6 of 9, built one by one.

**What exists.** `/downloads` already lists 110 titles from the university's own downloads, rules and manuals pages, in four plain bullet lists (`src/site/offices/profiles/downloads.ts`, verified 2026-11-06, sources named). The files themselves stay on the old site; the page lists titles only.

**What changes.**
- A search box that filters the titles as the visitor types: every word, any order, case and Urdu letter variants ignored (the same folding as site search).
- Four group buttons with counts (Statutes and decisions, Forms and slips, Rules, policies and acts, Manuals) plus All.
- A "PDF" or "Word" tag on a title only when the title itself says so ("(PDF)", "MS Word"). No other file facts are guessed.
- Each group has one honest link: "See this list on the university's site" (the page the titles came from), because the files are not hosted here.
- Without JavaScript the full list still shows, as today.

**Not invented.** Titles, spelling slips included, and the three source pages are unchanged. No file sizes, dates or addresses are added. The note that files live on the old site stays on screen.

**Not in this slice (needs the owner).** Hosting the files here, or a staff-editable list with real file addresses. That needs the PDFs or their addresses, and a CMS collection with a migration; the Merit lists collection already shows the pattern (link text plus a web address). Offered, not built.

**Paths.** `src/site/offices/{downloadsFilter.ts,DownloadsCentre.tsx,DownloadsCentre.module.css}`, `RichOfficePage.tsx`, `types.ts`, `profiles/downloads.ts`, `src/site/content/i18n.ts`, tests. No schema, route or token change, no migration.

**Risks.** Wrong "Word" tag on a title that merely contains the word "word"; counts out of step with the list; Urdu/RTL layout of the buttons; long titles on a phone.

**Tests.** Unit: filter (words, any order, Urdu variants, group), type tags (only when the title says so), counts. Visual: screenshots English, Urdu, phone, no-match.

**Gate.** CI green; screenshots reviewed by the owner before merge.
