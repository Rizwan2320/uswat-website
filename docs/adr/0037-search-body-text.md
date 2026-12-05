# ADR-0037 Search inside the text of published records

- Status: Proposed (lead, 2026-12-05). Owner chose the feature on 2026-12-05.
- Context: Search matched titles, summaries and addresses only (`docs/briefs/search-wider.md`). The index is read into the platform data cache, which refuses entries over 2 MB, so adding every body to the cached rows would break the cache silently.
- Decision: two new columns on the `search` collection, `bodyText` (plain text for excerpts) and `bodyFolded` (same folding as the query, for matching), each at most 20 000 characters per language, English and Urdu joined. Filled in `beforeSync` from public fields only. Matching is a database `like` per query word (words of 3 letters or more), the id lists cached per word under the existing search tag; the row list in the cache stays as small as before. Excerpts for the 20 hits on a page are read with one query.
- Alternatives considered: (1) Put the text in the cached rows: rejected, 2 MB limit. (2) Postgres full-text search or a trigram index: faster at scale but needs an extension and a language configuration for Urdu; not needed at a few thousand rows, can be added later without changing the field. (3) An outside search service: new dependency and new data processor, rejected under rule 9. (4) A localized field: the plugin syncs one language at a time and a visitor's language should not hide matches, so one combined field is simpler.
- Evidence: unit and integration tests named in the brief; prediction SEARCH-BODY-a in `docs/predictions.md`.
- Consequences: two columns, a larger search table, a Reindex step after deploy. Substring matching can match inside a longer word.
- Cost of reversal: stop reading the columns (the site falls back to title search at once); drop the two columns in a later migration.
- Reversal trigger: a search slower than the measured bound; any hidden field found in the text.
- Owner: lead. Review date: after the first reindex on the live site.
- Prediction: SEARCH-BODY-a.
