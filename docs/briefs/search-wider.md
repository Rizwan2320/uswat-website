# Wider site search (brief)

**Objective.** Search finds the people, departments, programmes and offices of the university as well as the news, notices, events, jobs, tenders and pages it finds today, and tells the visitor when a result has ended. Owner choice 2026-12-04, after the question "which things will search be able to search?"

**What exists today.** Titles, summaries and addresses of published CMS pages, news, notices, events, jobs and tenders (`docs/briefs/site-search.md`). Not people, not departments, programmes or offices, and nothing says when a job or tender has closed.

**Finding to fix (checked in code, 2026-12-04).** The lifecycle sweep archives expired jobs, tenders and events with a direct database update (`sweep.ts`, `db.updateOne`, no hooks) and leaves them "published". The search entry is therefore never removed, so **expired items stay in search with nothing to say they are over.**

**What a visitor gets.**
- New result kinds: **Person** (current people with a published record, the same cards `/people` already shows: name, designation, department), **Department**, **Programme**, **Office** (each office page the site already has). New filters People, Academics (departments and programmes), Offices; Pages also covers the site's built-in pages (Downloads, Open Day, Library and so on).
- A job, tender or event past its end date, and anything archived, keeps its place in search but shows a small label (Closed, Ended, Archived) and ranks below live results of equal relevance. It is not hidden: its own page is still alive and people look for old tenders.
- Records made by the sample seed carry the Sample label, as everywhere else.

**Not invented, not leaked.** People rows carry only what the public People page shows (no e-mail, phone, photo or any hidden field). The readers are the existing public ones (published only, public read rules). Offices come from the code profiles whose facts already carry sources.

**Rules.** No migration, no dependency. The existing cached readers are reused; the only new reads are one light query per jobs, tenders, events, notices and news for end dates (cached with the index).

**Left for the next step, said plainly.** Words *inside* the body of a page, notice or news item are still not searched. That needs a body-text field on the search record (a migration) and a different cache, because the platform's data cache refuses entries over 2 MB. Proposed as its own change.

**Paths.** `src/site/search/{shape,rank,queries,directoryRows}.ts`, `SearchPage.tsx`, `Search.module.css`, `src/site/content/i18n.ts`, tests.

**Risks.** A person appearing who should not (mitigated: same reader and filter as `/people`); the penalty hides a relevant ended item (mitigated: only a small penalty, never filtered); the cached index holding a stale end date up to 5 minutes; Sample people confused with real ones (labelled).

**Tests.** Unit: directory row builders, penalty order, ended labels, filter keys. Integration: an expired job shows as Closed and ranks below a live one; a published person is found and a former one is not; a draft person is not. Browser: screenshots English, Urdu, phone.

**Gate.** CI green; the owner reviews the screenshots before merge.
