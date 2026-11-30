# Brief: postgraduate degrees on department pages, and one listing page (A4-z30)

Written 2026-11-29 by agent 4 (lanes P4, P5), branch `p4/real-departments`, PR #116. The owner asked whether the MS, MPhil and PhD degrees of the other departments deserve pages of their own. Answer given: not thirty pages. The owner said "yes do that" to this plan: a "Postgraduate study" section on each department page that names such degrees, and one university-wide listing page.

**Objective.**
- Data in `src/site/academics/profiles/postgraduate.ts`: 38 entries across 17 departments, each with a level, a name and the status the department's page gives it (listed; in preparation; planned).
- A "Postgraduate study" band on a department page (after Programmes, with its own menu item) for the entries that have no programme page. Management and Commerce and the Geomatics diploma already have programme pages, so they show there, not twice.
- One page, `/academics/postgraduate`, built from the same data with the existing office-style renderer (`PAGE_PROFILES`), in the Academics menu, in the sitemap, with a banner and hero picture.

**Facts.** Everything comes from the department pages already cited on each department profile (read 2026-11-27, copies dated 2026-11-06). Statuses are exactly the page's words: "listed" where the page lists the degree, "in preparation" (Economics and Development Studies), "planned" (the Education PhD, "planned from spring 2025"; the Physics MS and MPhil, "intended"; the Tourism and Hospitality MPhil and PhD, an aim). No page gives a course list, fee, seat number or intake date for any of them, and none is shown. Entry rules that a department page does state (Media MS, Education, Physics, Chemistry, Forestry MPhil) stay in that department's own questions and are not copied.

**Not done, on purpose.** No separate page per MS, MPhil or PhD. A separate page is added only when a department supplies real content for one.

**Three in, two out (rule 9).** No new template, style, dependency or route type: the section uses the existing `IconCards`, the listing page uses the existing office-style renderer. What it removes: a "not built" list of about thirty pages from the status notes, and the need to say in each department's open points that its postgraduate degrees "appear in the text only".

**Paths touched.** NEW `profiles/postgraduate.ts`, `site/offices/profiles/postgraduate-programmes.ts`, `app/(site)/(cms)/academics/postgraduate/page.tsx`; `RichDepartmentPage.tsx`, `offices/profiles/index.ts`, `sitemap/entries.ts`, `content/nav.ts`, art lists in the two scripts and their generated pictures; tests (`pageProfiles`, a new `postgraduate` unit test). Routes and tokens are not edited by anyone else (lead merges).

**Risks.** (1) A status worded more strongly than the page. (2) Regenerating banners rewrites nine old SVGs: revert them. (3) The page-profile test checks every source against the route map and forbids some links. (4) Nothing here may read as an offer the page does not make: "planned" and "in preparation" are shown as such.

**Gate.** tsc, eslint, unit tests; axe, overflow and broken-image at 1440, 1024 and 390 px on the new page and on three department pages with the section (Economics, Biotechnology, Physics); a department without postgraduate degrees (Urdu) shows no section. The lead merges PR #116.
