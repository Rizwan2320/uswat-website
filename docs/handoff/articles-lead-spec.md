# Handoff to the lead: Articles on the public site (from the FP agent, 2026-11-29; updated 2026-12-01 for the rich editor, FP-28)

The portal will send approved articles to the public site. Everything below is on the public side and in the lead's area: I have not touched it. The portal side is in `docs/briefs/fp27-faculty-articles.md`.

## Update 2026-12-06 (owner request, after the first live test): what is blocked on the public site, and the one page for all articles

**For the lead. Nothing in this section has been built; all of it is in the public site's area.**

### Where things stand (live, 2026-12-05)
- The bridge works for profiles. Both Vercel projects now have `PORTAL_BRIDGE_SECRET` (same value), the portal has `PORTAL_BRIDGE_SITE_URL=https://uswat-website.vercel.app`, and both were redeployed. The owner approved a profile in the portal and its biography, research interests, office location and office hours appeared on `/people/mranwar`.
- A head approved a first article in the portal (faculty account `mranwar`, department DCST). It cannot reach the site: `POST /api/portal/publish` only accepts profile messages (`parseMessage`), there is no `articles` collection, and nothing calls `parseArticleMessage` or `applyArticleMessage` on the site side. The route answers every failure with the same empty 404, so the portal can only show "Waiting to reach the website" or "The website did not accept it yet" with a Send again button. The approval itself is kept; sending again later will deliver it.
- So today there is no place on the site where an approved article can be seen.

### What the owner asked for: one page that keeps every article from every department
Build `/articles` as the single list of all published faculty articles across all departments (this was already in section 2; the owner has now asked for it by name). Acceptance:
1. Lists every article with `status = published`, newest first, from all departments, paginated.
2. Each entry shows title, summary, author (linked to `/people/<slug>`), department, topic, date and reading time. Urdu articles use `dir="rtl"` and the Urdu font.
3. Filter by department and by topic, and the filter is in the address (so a filtered list can be shared). Show an empty state when nothing matches ("No articles yet").
4. `/articles/[slug]` shows the whole article from `blocks`, using `ArticleBlocks.tsx` as in section 3.
5. Reachable from the main menu (your choice where; News and Events or Research seem natural), included in the site search and the sitemap, and labelled Sample while the data is Sample.
6. Each person's page `/people/[slug]` and each department's page can list their own articles with a link to `/articles` filtered to them.

### One design point: take the department from the author's People record
The portal sends `department` as text, but the two lists name departments differently. For DCST the portal says "DCST" and the site says "Computer and Software Technology (DCST)" (this broke a head's invitation on 2026-12-05 until I matched on the department slug, `dcst`, which both sides share). So for filtering and for the department shown, **use the author's People record's department (a relationship) and ignore the message's `department` text**. That cannot drift. Keep the text only as a fallback label. If you would rather receive the slug, tell me and I will add `departmentKey` to `articleContract.ts` (portal lane) in one small change.

### What to change on the receiving side
- In `app/(site)/api/portal/publish/route.ts`: after the signature check, if `isArticleBody(raw)` then `parseArticleMessage` then `applyArticleMessage` (spec in section 3); otherwise keep the existing `parseMessage` path unchanged. Same empty 404 on any failure.
- Add the `articles` collection (section 1) and its Payload migration. Note: the site's build runs `payload migrate`, and preview builds currently fail on `20261203_194100_accounts_pages` ("column already exists"). Production builds from `main` have been fine; please look at it before adding another migration.
- `POST /api/portal/person` already exists (mine, merged) and answers "does this People page exist, and in which department", with the department slug. Reuse `personRecord.ts` for the author lookup if useful.

### How to check it, live, once built
1. In the portal, sign in as the faculty account `mranwar` (the owner's test account; ask the owner), open My records, Articles, open the approved article and press **Send again**. The row should change to **On the website** with an address.
2. Open `/articles`: the article is listed. Open its address: the whole article shows, with the byline linking to `/people/mranwar`.
3. Take it down in the portal: it disappears from `/articles` and its address answers not found.
4. Refuse test: an article message for a person with no People page is refused and nothing is created.

I have not been able to reach the public site from my sandbox, so none of the live checks above were run by me.

## 1. Collection `articles` (Payload)
| Field | Type | Notes |
| --- | --- | --- |
| `portalId` | text, unique, indexed | the portal's article id (a UUID); the upsert key |
| `slug` | text, unique | sent by the portal, stable once published; `^[a-z0-9-]{1,80}$` |
| `title` | text, max 200 | |
| `summary` | text, max 400 | |
| `body` | textarea, max 20000 | the author's markup source (markup-v1, ADR-0033). **Keep it, do not render it.** Render `blocks` |
| `blocks` | json | the approved block tree (see 3). Validated by `validateBlocks` inside `parseArticleMessage`, so what you receive is already clean |
| `topic` | select: `research`, `teaching`, `community`, `environment`, `technology`, `health`, `culture`, `policy`, `students`, `other` | one per article; the list is Sample and the owner may change it (portal and site must change together) |
| `readingMinutes` | number 1 to 600 | computed by the portal at approval (200 words a minute) |
| `language` | select `en` or `ur` | sets `dir` and the font for this article |
| `keywords` | array of text (max 5, each max 40) | |
| `department` | text | the author's department name as listed on the portal (Sample for demo) |
| `author` | relationship to `people`, by the message's `subject` (the People slug) | the byline links to the person's page |
| `approvedAt` | date | |
| `status` | select `published` or `unpublished` | the public list shows only `published` |

Origin of writes is `faculty` (like people), through the Local API with `context: { portalApproved: true }` so governance hooks and the audit log apply. Suggested: the collection is read-only in the admin UI for these fields, with a "Sample" label while data is demo.

## 2. Public pages (routes are yours)
`/articles` (newest first, filter by department and by topic, paginate), `/articles/[slug]` (title, byline linking to the person's page, department, topic, date, reading time, the blocks, keywords). `/people/[slug]` may list that person's articles. Add to the sitemap; `noindex` any `unpublished` slug (return 404 or 410). Urdu articles render right to left.

## 3. Receiver
Reuse `POST /api/portal/publish` and its signature check. The shared contract for articles is the new file `apps/web/src/modules/portal/bridge/articleContract.ts` (portal lane, in my PR; `contract.ts` is unchanged). It exports `isArticleBody(raw)` (true when `raw.kind === "article"`), `parseArticleMessage(raw)` (an allow-list parser: returns a clean message or `null`) and the `ArticleMessage` type. After the signature check, call `isArticleBody` on the parsed JSON: when true, route to a new `applyArticleMessage(payload, msg)` with `parseArticleMessage`'s result (answer 404 on `null`, as for any refused message); any other body is parsed exactly as today. Message:

```json
{ "kind": "article", "action": "publish" | "unpublish", "portalId": "uuid", "slug": "...", "subject": "<People slug>",
  "title": "...", "summary": "...", "body": "...", "language": "en", "topic": "research", "readingMinutes": 3,
  "blocks": [ { "type": "h2", "c": [ { "t": "text", "v": "..." } ] }, { "type": "ul", "items": [ [ { "t": "text", "v": "..." } ] ] } ],
  "keywords": ["..."], "department": "...", "approvedAt": "ISO" }
```
Block types: `p`, `h2`, `h3`, `quote` (each with `c`, a list of inline nodes) and `ul`, `ol` (each with `items`, a list of inline-node lists). Inline nodes: `{t:"text",v}`, `{t:"strong",c:[...]}`, `{t:"em",c:[...]}`, `{t:"link",href,v}` (http and https only). Nothing else can appear; `validateBlocks` refuses anything else.

**Rendering.** Copy `apps/web/src/modules/portal/articles/ArticleBlocks.tsx` (plain React, no dependency; it never sets raw HTML; links get `rel="noopener noreferrer nofollow ugc"`; pass `headingOffset` so the article's headings sit below the page's h1) and the `.article-prose` rules in `modules/portal/portal.css`. Do not parse `body` and do not use `dangerouslySetInnerHTML` anywhere for articles. Old rows approved before 2026-12-01 had no tree; the portal derives one from the body before sending, so every message has `blocks`.
Store `blocks`, `topic` and `readingMinutes` as sent. Rules: refuse (`no-record`) if no People record has `subject`; upsert by `portalId`; `unpublish` sets `status = unpublished` and never deletes; unknown keys are refused; lengths as above; revalidate `/articles`, the article and the author's page.

The portal side is already tested against a stand-in receiver (`docs/evidence/FP27/scripts/fake-site.mjs`, which re-implements the HMAC check on its own): signed `publish` and `unpublish` messages arrive with the fields above, a refusal or an outage leaves the approval in place and the author gets a Send again button, and the same message may arrive twice (an upsert by `portalId` makes that safe). The real `applyArticleMessage` is yours (or tell me to write it under an ADR-0027-style exception and I will).
