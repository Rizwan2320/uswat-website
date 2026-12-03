# Scholarships and financial aid page (brief)

**Objective.** One page where a student or parent sees which scholarships and loan schemes the university lists, which notice is current, which forms exist and whom to ask. Owner request, item 9 of 9.

**The fact problem, stated first.** The university's Financial Aid Office page names ten schemes and one rule, and gives **no amounts, eligibility rules, deadlines or application steps** (its own text; see `profiles/financial-aid.ts`, `openPoints`). The plan forbids invented facts, so this page does not have a "check my eligibility" tool, a deadline table or amounts. It says plainly what is not published and points to the office.

**What a visitor gets.** Page `/admissions/scholarships` (new, in the Admissions menu).
- *Current notices:* the KPEF Merit-cum-Inaffordability Scholarship Scheme 2025-26 and the Student Loan Schemes notice, as outside links to the university's own notices.
- *The ten schemes the office lists*, names exactly as the office writes them. A small label (Scholarship, Loan, Fee reimbursement) appears only when the name itself says so; nothing is classified by us.
- *The office's one stated rule* (a student who gets other aid and is admitted on bench fee cannot apply for another scholarship), worded as the page's own rule.
- *Forms the university lists* that name a scholarship or stipend (titles taken from the Downloads page data), with a link to Downloads. The files stay on the university's site.
- *Ask the office:* its page, the three staff named there (no personal e-mails), a link to the office page on this site.
- A "what this page does not know" box: amounts, eligibility, deadlines, how to apply.

**Single source of truth.** Scheme names, forms and staff are read from the existing profiles (`financial-aid.ts`, `downloads.ts`), so a correction there reaches this page. Nothing is typed twice.

**Rules.** No migration, no dependency, no script on the page (server component). English plus Urdu chrome (drafts for native review); scheme names and form titles stay as the university writes them.

**Paths.** `src/site/scholarships/{data.ts,ScholarshipsPage.tsx,Scholarships.module.css}`, route `src/app/(site)/(cms)/admissions/scholarships/page.tsx`, `content/nav.ts`, `sitemap/entries.ts`, `content/i18n.ts`, test `tests/unit/scholarships.unit.spec.ts`.

**Risks.** A visitor reads the page as a promise of aid (mitigated: banner that says what is not known); the scheme list changes on the university site and ours goes stale (mitigated: `verifiedAt` shown on the page); form titles dated in the past (shown as the university titles them); the menu and search quick-link tests pick up a new entry.

**Tests.** Unit: the ten names come from the profile, labels only where the name says so, forms are the ones naming a scholarship or stipend, notice links equal the menu's, source and date present, no digits that look like amounts, menu entry and route exist. Browser: screenshots English, Urdu, phone.

**Gate.** CI green; the owner reviews the screenshots before merge.
