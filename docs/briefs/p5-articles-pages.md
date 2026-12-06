# Brief: Articles, PR 2 of 3 (the public pages)

Agent 4 (P4 and P5), 2026-12-06. Assignment: `docs/briefs/p4p5-articles.md`. Stacked on PR #277 (receiver and collection); retarget to `main` once #277 merges.

## Objective
`/articles` lists the published faculty articles, newest first, 12 to a page, filtered by department and by topic with both kept in the address; `/articles/[slug]` shows one article. An article that was taken down, or never existed, answers 404.

## Paths
New: `src/site/facultyArticles/` (`params.ts`, `shape.ts`, `queries.ts`, `ArticleBlocks.tsx`, `FacultyListing.tsx`, `FacultyArticlePage.tsx`, `FacultyArticles.module.css`), `src/app/(site)/(cms)/articles/page.tsx` and `[slug]/page.tsx`, unit and integration tests, `src/site/content/i18n.ts` (Urdu for the fixed words). The folder is named `facultyArticles` because `src/site/articles` is the News and Notices template. Read only: `src/modules/portal/articles/markup.ts` (types and `validateBlocks`). Not touched: menu, tokens, the portal lane.

## Rules followed
- Only `blocks` is drawn, and it is checked again with `validateBlocks` before drawing (the database is not trusted more than the message was). `body` is never read by a page. No `dangerouslySetInnerHTML`. Links `rel="noopener noreferrer nofollow ugc"`.
- Department and the Sample label come from the author's People record: the department filter looks the department up by slug and filters on the author's department; an article is labelled Sample while its author's record is Sample.
- Urdu article: `lang="ur" dir="rtl"` and the Urdu typeface on the article body; headings and byline of the page stay in the site's language. Fixed words go through `T`.
- Logical CSS only, tokens only (no hex), no `unicode-bidi: plaintext` on inline spans in headings (ADR-0008), 44 px targets, plain links and a GET form (works without JavaScript).
- No menu item (owner decision 2026-11-12; the item is added in Admin, see the PR text).

## Risks
- Pages read through `unstable_cache`; the receiver revalidates `list:articles`, `/articles`, the article and the author. A taken-down article is gone from the cached list within that call, not after the 5 minutes.
- A filter combination with no rows must show the empty state and still answer 200; a page past the end is 404.
- The department filter joins through the author; the author's department can change later and old articles follow it (intended).

## Tests
Unit: parameters (bad values ignored, canonical address), shape (department from author, Sample, Urdu, an invalid block tree draws nothing), `ArticleBlocks` (no raw HTML: a `<script>` string is text; heading offset; link rel). Integration: list order, filters, pagination, taken-down 404, unknown slug 404, public read cannot see an unpublished row. Browser: axe on `/articles`, a filtered empty list and one article in English and one in Urdu at 1366 and 390 (added to the `public-a11y` spec); a look at the right-to-left page.

## Gate
Typecheck, lint, suites, CI (check, browser, axe, public-a11y, admin-e2e) green, the three page kinds pass axe.
