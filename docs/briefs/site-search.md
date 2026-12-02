# Site-wide search, English and Urdu (brief)

**Objective.** A visitor types a few words, in English or Urdu, spelled roughly, and finds the right news, notice, event, job, tender or page, best match first. Owner request 2026-12-01 (item 5 of 9, built one by one).

**What exists today.** `/search?q=` and the search box in the header. It matches the whole phrase as one block of letters ("fee notice" finds nothing if the title says "notice for fee"), sorts by title, has no filter and no Urdu handling. Only published CMS records are in the index (`search` collection). Many main pages (Admissions, Academics, Research, campuses) are written in code, not in the CMS, so they are not found at all.

**What a visitor gets.**
- Every word must match, in any order, in the title, summary or address; title matches rank first, then word starts, then summary.
- Urdu typed with an Arabic keyboard still matches Urdu text (Arabic ي ك ه against Urdu ی ک ہ), ignoring vowel marks and invisible joiners; Arabic-Indic and Persian digits match 0-9.
- A small typo is forgiven only when nothing matches exactly ("admisions" finds Admissions); the page says so.
- Filter by type (All, News, Notices, Events, Jobs, Tenders, Pages) with plain links, so it works without JavaScript.
- Matched words are marked in the title and summary.
- A "Quick links" box lists the main site sections (from the site menu, already in the code) when the words match their English name or the Urdu name the site already has for them.

**Not invented.** No new facts. Quick links use the menu's own labels and addresses. Urdu for the new page words is a first draft marked for native review, like the rest of the site chrome. Urdu search only finds Urdu text that editors have actually entered; the site holds English text for most records today (owner-side open item), so most Urdu searches will find the quick links and any Urdu-titled records, not translated copies.

**Rules.** Published only (unchanged index). No migration: the index of published titles, summaries and addresses is read once, kept in memory for the page (cached, up to 5 000 newest records), and matched in code. A change to any searchable record drops that cache (tag `search-index`), so a new notice is found within a second or two, as the journey tests expect. Query text is shown as text, never as markup. Length caps unchanged (100 characters, 100 pages).

**Why not a database index now.** ADR-0007 says full-text on PostgreSQL first; that needs an extension and a migration and does not do Urdu letter folding by itself. At this size (hundreds to a few thousand records) code matching is fast, adds no dependency and no migration, and can be replaced behind `searchSite()` later. Three-in, two-out: adds no dependency; removes the "whole phrase only" matching and the separate hand-written `like` query.

**Paths touched.** `src/site/search/{normalize,rank,directory}.ts` (pure), `queries.ts`, `shape.ts`, `SearchPage.tsx`, `Search.module.css`, `src/plugins/index.ts` (cache drop on change), `src/site/content/i18n.ts`, tests. No admin, schema or migration change.

**Risks.** Cache not dropped (stale results), a wrong letter fold that matches unrelated words, typo tolerance returning noise, cost of matching 5 000 records per request, Urdu page layout (right to left) not reviewed by a native reader.

**Tests.** Unit: folding (Arabic/Urdu letters, marks, joiners, digits, case), word matching, ranking order, typo rule, highlight spans, quick links. Integration: published only, all words in any order, type filter, typo fallback, cache tag dropped on change. Existing search tests still pass; journey search checks unchanged.

**Gate.** CI green; screenshots (English results, Urdu results, typo note, filter, empty) reviewed by the owner before merge.
