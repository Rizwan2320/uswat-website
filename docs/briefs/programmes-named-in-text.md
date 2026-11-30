# Brief: the eleven programmes that department pages name but no page shows (A4-z29)

Written 2026-11-29 by agent 4 (lanes P4, P5), branch `p4/real-departments`, PR #116. The owner asked "which pages are unbuilt, build them".

**Objective.** Eleven programme pages in the DCST programme layout, each under a department page that already exists and already names it:
BS Forensic Sciences (Biotechnology, Genetics, Forensic and Microbiology), BS Fisheries (Zoology), BS Digital Marketing, BS Business Analytics, BS Accounting and Finance,
BS Islamic Banking and Finance, MBA, Executive MBA (EMBA), MS Management Sciences and PhD Management Sciences (Management and Commerce), and the one-year
postgraduate Diploma in Geomatics (GIS and RS) (Environmental Sciences).

**Facts.** Only the names, the level, and (for the diploma) "one year" come from the department pages (read 2026-11-27, copies dated 2026-11-06; Management also says MBA and
EMBA each run for business and non-business streams). No page gives an eligibility rule, a fee, a seat count, a duration for the master's and doctoral degrees, or a staff
list for any of the eleven. So each page is `draft`, its study plan is marked illustrative, the plan length follows the usual pattern (BS four years; the others as written in
the plan and said to be unconfirmed), and nothing is shown as an eligibility rule or a date.

**Not built, and why.**
- Institute of Cultural Heritage, Tourism and Hospitality Management: the Archaeology page says it was split in 2025 into the Archaeology and the Tourism and Hospitality departments, which already carry its content. A third page would duplicate and contradict them; the address should redirect (lead's call).
- Faculty of Life Sciences: the saved page is a Dean's message and lists no departments; a faculty page would need a department list no source gives. It also calls the same person Dean where the Tourism page calls him Vice Chancellor.
- Shangla "Department of Computer and Software Technology": the saved page is headed "Department of Computer Science", names a different chairman, and does not mention Shangla; the owner said not to add computer programmes to DCST.
- MS, MPhil and PhD pages for every other department (about thirty named in text): a separate decision, not part of this batch.

**Paths touched.**
- NEW `src/site/academics/profiles/departments/management-degrees.ts` (eight programmes) and `programmes-named-in-text.ts` (Forensic, Fisheries, Geomatics); registered in `profiles/index.ts`; the four department profiles list them in `disciplines` and their ledes and open points are updated.
- `alumni.ts`: three stand-in works each (33). `scripts/import/seeds/data.ts`: eleven programme rows. Art lists in `scripts/make-academic-art.mjs` and `make-office-banners.mjs` and the generated pictures.
- `AlumniWorkPage.tsx`: the line under the title used "BS " + short name, which reads "BS MBA"; it uses the programme's badge like the programme page does.
- Tests: the page-profile and alumni lists and counts, seed counts and labels, concurrency counts.

**Risks.** (1) Regenerating banners rewrites nine existing SVGs: revert them. (2) A postgraduate programme under a "BS" label somewhere (badge, hero title, "BS" in text): checked on each page. (3) Counts in tests must move together. (4) Nothing invented may read as a fact.

**Gate.** tsc, eslint, unit tests; axe, overflow and broken-image at 1440, 1024 and 390 px on the eleven pages and the four department pages; the DCST pages unchanged. The lead merges PR #116.
