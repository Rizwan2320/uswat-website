# Merit and fee calculators (brief)

**Objective.** An applicant can work out an aggregate and a fee total on the site without a phone call. Owner request, item 7 of 9.

**The fact problem, stated first.** `docs/` and the code hold no real merit formula and no real fee table. The university's own Admission Rules, Online Admissions and Fee Structure pages are empty (see `profiles/admissions-hub.ts`), and the plan forbids invented facts. So both calculators ship **labelled Sample**: the weights and the fees are placeholders, shown with a Sample label and a note on the page and next to every result, and they cannot be mistaken for the university's figures. The engine is real and tested; only the numbers are placeholders.

**What a visitor gets.** Page `/admissions/calculators` (new, in the Admissions menu).
- *Merit calculator:* for each part of the formula (three sample parts: Matric, Intermediate, Entry test) the visitor types marks obtained and total marks. The page shows each part's contribution and the aggregate percentage, live. It refuses a missing, negative or too-large mark and says which field.
- *Fee calculator:* pick a programme row, see the first-semester total, the later semesters and the whole-programme total, broken into admission fee, tuition and other charges.
- English and Urdu labels (drafts for native review); works at 390 px; results are announced to screen readers.

**How real numbers go in.** One file, `src/site/calculators/config.ts`: each calculator has `verified`, `source` (a web address) and `verifiedAt`. While `verified` is false the Sample labels show; the day the Admissions office supplies the formula and the fee schedule with a source, they are typed in, `verified` flips, and the labels go away. A test fails if `verified` is true without a source and a date. A staff-editable version (a global in the admin, like Campus status) needs the real data first and a migration; offered, not built.

**Rules.** No migration, no dependency, nothing sent anywhere (all in the browser; no marks are stored or logged). Not an offer of admission: the page says the university's own merit list decides.

**Paths.** `src/site/calculators/{config,merit,fee}.ts`, `MeritCalculator.tsx`, `FeeCalculator.tsx`, `CalculatorsPage.tsx`, CSS, route `src/app/(site)/(cms)/admissions/calculators/page.tsx`, `nav.ts`, `sitemap/entries.ts`, `i18n.ts`, tests.

**Risks.** A visitor reads Sample numbers as real (mitigated: label on page, on each result, in the page title area); rounding (cent-level in float); Urdu layout; the search quick links and the menu test pick up a new menu entry.

**Tests.** Unit: aggregate maths and rounding, validation messages, fee totals, the provenance guard, menu entry. Browser: screenshots English, Urdu, phone, an error state.

**Gate.** CI green; the owner reviews the screenshots before merge.

**Update 2026-12-05.** The numbers are no longer edited in `config.ts`: they are typed in Admin, Admission calculators (docs/briefs/calculators-editable.md). `config.ts` keeps only the Sample defaults.
