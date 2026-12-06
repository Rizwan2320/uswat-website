# Brief: Articles, PR 3 of 3 (person and department pages, sitemap, search)

Agent 4 (P4 and P5), 2026-12-06. Assignment: `docs/briefs/p4p5-articles.md`. Built on PR #277 (receiver and collection, merged) and PR #282 (public pages, open; this branch is cut from it).

## Objective
- The author's `/people/[slug]` and every department page list the newest three of their published articles, with a link to `/articles?author=…` or `/articles?department=…` that shows the total.
- `/articles` and every published article are in the sitemap; a taken-down article is not.
- Site search finds articles by title, summary and block text (ADR-0037), and stops finding one that is taken down.

## Paths
New: `src/site/facultyArticles/ArticlesStrip.tsx` (one async server component used by both pages), `src/migrations/20261206_123632_articles_search.{ts,json}`, tests. Changed: `src/site/people/PersonPage.tsx`, `src/site/academics/RichDepartmentPage.tsx`, `src/site/organisation/Pages.tsx` (`DepartmentPage`), `src/site/sitemap/entries.ts` and `collect.ts`, `src/search/bodyText.ts`, `src/site/search/shape.ts`, `src/plugins/index.ts`, `src/collections/Articles.ts` (one hook), `src/site/content/i18n.ts`. Not touched: menu, tokens, the portal lane, routes.

## Rules followed
- No section appears when there are no articles (no empty heading on a page for a person who writes nothing).
- Search entries are made on receipt; an `unpublished` article is deleted from the search index by an `afterChange` hook (the plugin only drops draft unpublish).
- Adding a collection to the search plugin adds `search_rels.articles_id`: one migration, nothing else altered.
- Urdu fixed words through `T` and `i18n.ts`. Logical CSS, tokens only.

## Risks
- Pages are cached 300 s; the receiver already revalidates `/people/{author}` on change, the department page waits for its 5 minutes.
- Department list goes through the authors of the department (two reads), as the filter on `/articles` does.
- Reindex: none needed (no article exists before this release; entries are made on receipt). The Search collection Reindex button in Admin exists if ever needed.

## Tests
Unit: sitemap entries for articles. Integration: recent articles by author and by department (order, limit 3, total, unpublished excluded), search finds and forgets. Browser: axe on a person page and a department page that carry articles (added to `public-a11y`).

## Gate
Typecheck, lint, suites, `db:migrate` on a fresh database, CI green; no hex outside `tokens.css`.
