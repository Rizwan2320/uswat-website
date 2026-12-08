# Evidence: Articles on the public site (agent 4, P4 and P5, 2026-12-06)

Assignment: `docs/briefs/p4p5-articles.md`. Pull requests: #277 (receiver and collection, merged), #282 (public pages), #287 (person and department lists, sitemap, search). Decision record: ADR-0039 (collection), ADR-0037 (search).

## Route inventory
| Address | Kind | What it does | Added in |
|---|---|---|---|
| `POST /api/portal/publish` | receiver (existing route) | After the signature check, an article body goes to the article path; any other body takes the old profile path unchanged. Any failure is an empty 404. Revalidates `list:articles`, `/articles`, `/articles/{slug}`, `/people/{author}` when something changed. | #277 |
| `/articles` | page | Published articles newest first (approval date), 12 a page, filters `department`, `topic`, `author` in the address. A page past the end, or an unknown filter, answers 404; none yet shows "No articles yet". | #282 |
| `/articles/[slug]` | page | One article from its checked `blocks` only (`body` is never read). Taken down or unknown answers 404. Urdu article is `lang="ur" dir="rtl"`. | #282 |
| `/people/[slug]` | page (existing) | "Articles by this person": newest three and a link to `/articles?author=`; nothing when none. | #287 |
| `/academics/departments/[slug]` | page (existing, both layouts) | "Articles": newest three of the department's people and a link to `/articles?department=`; nothing when none. | #287 |
| `/content-sitemap.xml` | sitemap (existing) | `/articles` and each published article. A taken-down article is absent. | #287 |
| `/search` | page (existing) | Articles are a search type ("Article"); found by title, summary and block text; forgotten when taken down. | #287 |

Not added: a menu item (the owner adds "Faculty Articles" under News and Events in Admin), a home page band (the main agent's page).

## Data
- Collection `articles`: receive-only. Create, update and delete are false for everyone; staff read all rows, the public reads published rows only; the signed receiver writes through the Local API. The audit plugin covers it.
- Migrations: `20261206_061327_faculty_articles` (tables), `20261206_123632_articles_search` (`search_rels.articles_id`). Both ran clean on a fresh database.

## Tests run (this sandbox, scratch Postgres)
- Unit 1 992 passed; integration 795 passed (one file skipped by design) on a fresh database, before the home band was taken out of #287.
- New and changed files: `portalArticles` (receiver, 19), `facultyArticles` unit (17) and integration (8), `facultyArticlesSearch` unit (4) and integration (4), `sitemap` integration (one test added), `sitemapEntries` unit, `access.matrix`, `revalidateOnChange`.
- A mutation check on the search delete hook failed the right test.
- Typecheck clean; lint 0 errors (222 old warnings).
- Axe: 0 violations on 32 public pages at 1366 and 390 px (64 checks, plus one self-test that proves the check can fail: 65 tests) on a production build, including `/articles`, a filtered list, two article pages (English and Urdu), a person page and a department page that carry articles. Screenshots looked at.
- CI: #282 green (check, browser, axe); #287 started when opened (see the PR for the result).

## Live check (after the lead merges and deploys): NOT RUN
The sandbox cannot reach the live site, and the check needs the owner's `mranwar` test account. For whoever has both:
1. In the faculty portal, send the approved article again. The row becomes "On the website".
2. `/articles` lists it, and the byline links to `/people/mranwar`.
3. Take it down in the portal. It is gone from `/articles`, from `/people/mranwar` and from search, and its address answers 404.
4. A message for a person who has no People page is refused (the portal shows the refusal; nothing appears on the site).
Allow up to 5 minutes for the department page, which is not revalidated by name.

## Not run
- Visual project (no workflow runs it; the home baseline is unaffected because no home change is in this work).
- A native Urdu read of the new fixed words (draft translations, marked as draft in `i18n.ts`).
- A Vercel preview build against the `previews` database (blocked by the old renamed-migration row; see the PR 1 notes in STATUS).
- The `seedBuiltPages` integration tests on a reused database: they expect a fresh one.
