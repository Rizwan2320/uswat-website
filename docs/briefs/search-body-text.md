# Search inside page text (brief)

**Objective.** Search finds words that appear in the body of a page, news item, notice, event, job or tender, not only in its title, summary and address. Owner choice 2026-12-05 ("go ahead one by one"; the item was left open in `search-wider.md`).

**What exists today.** Titles, summaries and addresses of published records, plus people, departments, programmes and offices (`search-wider.md`). A word that appears only in a notice's text finds nothing.

**What a visitor gets.** A record whose text contains every word of the query is a result, ranked below title, summary and address matches. A result found only through its text shows a short excerpt with the words marked, under a small "Found in the text" label, so it does not look like a wrong answer. English and Urdu text are both searched.

**How.** The search record gets two read-only fields: the plain text of the record (for the excerpt) and its folded form (for matching, folded by the same code as the query). They are filled when a record is saved or when "Reindex" is pressed in Admin, Search. The text is read only from fields the public page already shows (excerpt, body, text blocks, attachment labels, event venue). Matching is a database query per query word, kept in a small cache per word. The text itself never goes into the platform's data cache (2 MB limit per entry), which is why the earlier design was left for a separate change.

**Not leaked.** Only fields that the public page shows. Not e-mail, phone, governance, internal notes or hidden fields. Only published records are in the index (drafts are not synced; unpublishing removes the entry).

**Rules.** One migration (two new columns on the search table, nothing dropped). No dependency. Rule 9: adds a feature, justified in ADR-0037. Existing records have no text until a reindex; until then search behaves as it does today.

**Paths.** `src/search/{bodyText,beforeSync,fieldOverrides}.ts`, `src/site/search/{bodyMatch,rank,queries,shape,SearchPage}.ts(x)`, `Search.module.css`, `src/site/content/i18n.ts`, `src/i18n/urWords.ts`, one migration, tests, ADR-0037, prediction SEARCH-BODY-a.

**Risks.** Slow search on a big index (a substring scan over a few thousand rows, measured below); a stale excerpt up to five minutes; a word that matches inside another word (substring; ranked lowest, words under 3 letters are not matched in text); the reindex briefly empties a kind (documented).

**Tests.** Unit: text extraction (rich text, blocks, localized, nothing hidden), folding, ranking tier, excerpt. Integration: save a notice with a body word, find it; unpublish, gone; Urdu body found by an Urdu word; a draft word not found. Browser: screenshots English, Urdu, phone, on a local database.

**Gate.** CI green; owner approves the merge; after the deploy a platform admin presses Reindex (not run by me on Neon).
