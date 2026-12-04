# Editable calculator numbers (brief)

**Objective.** Staff can type the merit formula and the fee schedule in Admin, so the calculators stop depending on a code change the day the university supplies its numbers. Owner request 2026-12-04 ("go ahead one by one", after the offer of "editable calculator numbers in Admin, source and date required").

**The fact rule, unchanged.** Nothing here supplies a number. The calculators keep showing the Sample values and the Sample label until someone with authority publishes real numbers with a source address and a date and switches "official" on. Sample stays the default whenever the global is empty, invalid or unreachable: the page never breaks and never shows an unlabelled guess.

**What staff get.** Admin, Content, "Admission calculators" (a global with drafts and versions, same menu roles and same publish gate as the admissions contact: an editor saves drafts, an approver, site manager or platform admin publishes; restoring an older version needs the same authority).
- *Merit formula:* a list of parts (label, share in percent). To publish, the shares add up to 100 (at most 8 parts).
- *Fee schedule:* a list of programmes (name, semesters 1 to 20, admission fee once, tuition per semester, other charges per semester; whole rupees; at most 30).
- For each of the two: an "official numbers" switch, a source (an https address) and a date. Switch on without a source or with a future date: publishing is refused with the reason. Switch off: the numbers publish but the page keeps its Sample label.
- An empty list means "use the Sample values".

**What visitors see.** The same page and calculators as today, fed from the published global. Official and unofficial sections are labelled independently (merit official, fees still Sample is possible).

**Paths.** `src/governance/calculators.ts` (rules, pure), `src/globals/AdmissionCalculators/{index,hooks}.ts`, `src/site/calculators/{content,map}.ts`, the two calculator components (take the numbers as props), `CalculatorsPage.tsx` (async), `staffAccess.ts`, `payload.config.ts`, `i18n/urWords.ts`, one migration, tests, STATUS, prediction CALC-ED-a.

**Rules.** One migration (new tables only), no dependency, nothing stored about visitors (the calculators still run in the browser only). Rule 9 (three in, two out): adds a global; removes the code-edit step for numbers and the "type it in config.ts and flip a flag" instruction in the brief of item 7 and in `config.ts`.

**Risks.** A published but wrong number (mitigated: source and date required for "official", Sample label otherwise, version history, restore); a weights typo (the 100 rule); a stale page after a save (tag and path refresh); Urdu strings are drafts for native review.

**Tests.** Unit for the rules and the mapper (fallbacks, labels, bad data ignored). Integration on a real database: who can publish, each refusal, versions and restore, what a visitor can read (published only), what is refreshed. Existing unit tests for the maths stay as they are. Browser: not run (sandbox cannot reach the site; screenshots from a local dev server instead).

**Gate.** CI green; the owner approves the merge.
