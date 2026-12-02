# Admissions countdown (brief)

**Objective.** The green admissions bar under the statistics tells the truth about the clock by itself: "Admissions open, closes in 12 days", then "Closed" after the last day, and "Opens in N days" before a new intake. Staff enter the dates once in the admin. Owner request 2026-12-01 (item 1 of 9, built one by one).

**Three phases.** Upcoming (an "opens on" date is set and has not arrived): "Admissions {intake} open soon", detail "Opens {date} | in N days", button "View Admissions". Open (from the opening day to the end of the last day, Pakistan time): "Admissions Open – {intake}", detail "Apply Online | Closes in N days" ("closes tomorrow", "last day today"). Closed (after the last day): as today.

**Not invented.** No real dates are added. The sourced fallback in `content/admissions.ts` (30 Sept 2026, unverified, already passed) is unchanged, so with an empty form the bar still says Closed. Screenshots use Sample dates entered in a scratch database only.

**Paths touched.** `globals/HomeContent/index.ts` (one new field, "First day to apply", with a check that it is not after the last day), one migration, `site/home/homeMap.ts` (`opensISO`), `site/lib/admissions.ts` (three phases, day count), `site/components/AdmissionsBanner.tsx` plus a small client part so the count and the phase update in the browser without a reload, `i18n/urWords.ts` (admin label), tests.

**Rules.** First render in the browser equals the server HTML (hydration-safe); the browser then re-reads the clock every minute. Day counts are Pakistan calendar days. Clearing the opening date returns today's behaviour exactly.

**Risks.** Hydration mismatch, stale cached HTML (page cache 5 min, fixed by the browser clock), Urdu admin string coverage test, migration chain.

**Tests.** Unit: phase and day-count maths (before opening, opening day, last day, midnight rollover, empty opening date), mapper. Integration: the validation. Visual: home baselines unchanged with no dates; screenshots of the three phases.

**Gate.** CI green; screenshots reviewed by the owner before merge.
