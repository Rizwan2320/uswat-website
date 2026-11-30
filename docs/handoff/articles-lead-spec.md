# Handoff to the lead: Articles on the public site (from the FP agent, 2026-11-29)

The portal will send approved articles to the public site. Everything below is on the public side and in the lead's area: I have not touched it. The portal side is in `docs/briefs/fp27-faculty-articles.md`.

## 1. Collection `articles` (Payload)
| Field | Type | Notes |
| --- | --- | --- |
| `portalId` | text, unique, indexed | the portal's article id (a UUID); the upsert key |
| `slug` | text, unique | sent by the portal, stable once published; `^[a-z0-9-]{1,80}$` |
| `title` | text, max 200 | |
| `summary` | text, max 400 | |
| `body` | textarea, max 20000 | plain text; paragraphs split on a blank line; render as text nodes, never as HTML |
| `language` | select `en` or `ur` | sets `dir` and the font for this article |
| `keywords` | array of text (max 5, each max 40) | |
| `department` | text | the author's department name as listed on the portal (Sample for demo) |
| `author` | relationship to `people`, by the message's `subject` (the People slug) | the byline links to the person's page |
| `approvedAt` | date | |
| `status` | select `published` or `unpublished` | the public list shows only `published` |

Origin of writes is `faculty` (like people), through the Local API with `context: { portalApproved: true }` so governance hooks and the audit log apply. Suggested: the collection is read-only in the admin UI for these fields, with a "Sample" label while data is demo.

## 2. Public pages (routes are yours)
`/articles` (newest first, filter by department, paginate), `/articles/[slug]` (title, byline linking to the person's page, department, date, body, keywords). `/people/[slug]` may list that person's articles. Add to the sitemap; `noindex` any `unpublished` slug (return 404 or 410). Urdu articles render right to left.

## 3. Receiver
Reuse `POST /api/portal/publish` and its signature check. The shared contract for articles is the new file `apps/web/src/modules/portal/bridge/articleContract.ts` (portal lane, in my PR; `contract.ts` is unchanged). It exports `isArticleBody(raw)` (true when `raw.kind === "article"`), `parseArticleMessage(raw)` (an allow-list parser: returns a clean message or `null`) and the `ArticleMessage` type. After the signature check, call `isArticleBody` on the parsed JSON: when true, route to a new `applyArticleMessage(payload, msg)` with `parseArticleMessage`'s result (answer 404 on `null`, as for any refused message); any other body is parsed exactly as today. Message:

```json
{ "kind": "article", "action": "publish" | "unpublish", "portalId": "uuid", "slug": "...", "subject": "<People slug>",
  "title": "...", "summary": "...", "body": "...", "language": "en", "keywords": ["..."], "department": "...", "approvedAt": "ISO" }
```
Rules: refuse (`no-record`) if no People record has `subject`; upsert by `portalId`; `unpublish` sets `status = unpublished` and never deletes; unknown keys are refused; lengths as above; revalidate `/articles`, the article and the author's page.

The portal side is already tested against a stand-in receiver (`docs/evidence/FP27/scripts/fake-site.mjs`, which re-implements the HMAC check on its own): signed `publish` and `unpublish` messages arrive with the fields above, a refusal or an outage leaves the approval in place and the author gets a Send again button, and the same message may arrive twice (an upsert by `portalId` makes that safe). The real `applyArticleMessage` is yours (or tell me to write it under an ADR-0027-style exception and I will).
