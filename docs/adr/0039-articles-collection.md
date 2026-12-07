# ADR-0039 Faculty articles are a receive-only collection, not a governed record

- Status: Proposed. Amended 2026-12-07 (owner: "YES GO AHEAD" to a staff hide switch and editable wording; see the Amendment below).
- Context: The faculty portal sends an article that a reviewer in the portal has already approved (FP-27, ADR-0032). The site must store it and show it. The governed collections (pages, notices, people) start every record as a draft and move it through review, approval and publish by named roles, with `governance.origin` in `editor | importer | watcher`. An approved portal article has no draft stage on the site; the portal is the author and the reviewer.
- Decision: `articles` is a plain collection with a `status` of `published | unpublished`. Nobody creates, updates or deletes it through the REST API or the admin (access `false`); the signed receiver writes it through the Local API as the system. Staff may read every row, the public reads only `published` rows. The audit plugin covers it like every collection. Fields the portal owns are shown read-only in the admin. Department comes from the author's People record.
- Alternatives considered: (1) `governedCollection` with `approvedElsewhere` for the system (as People does): it forces `status: draft` on create and needs `CREATE_PUBLISHED` bypasses, so a first publish would need two writes and a rule change in the policy hook. (2) Add `faculty` to the origin list: an enum change on every governed table for one value. (3) Store articles as `posts`: posts have a rich-text `content` field and a different lifecycle; the portal's block tree would have to be converted, and a second copy of the text would have to stay in step.
- Evidence: `docs/briefs/p5-articles-receiver.md`; prediction ART-RECV-a; the tests named in the brief.
- Consequences: An editor on the site cannot correct an article; the author does it in the portal and sends again. A bad article is taken down from the portal (`unpublish`), or by a platform admin editing the database through a migration; there is no admin button on purpose. One new feature (a collection and a route branch). It lets us remove nothing today; the alternative of converting to posts would have added a converter and a sync check.
- Cost of reversal: Low before real articles exist (drop the table); afterwards an export of the rows.
- Reversal trigger: The university wants site editors to edit or hide faculty articles; then move to a governed collection and add the origin value in one migration.
- Owner: Agent 4 for this task, then the lead.
- Review date: When the owner decides how articles join the main menu.
- Prediction: ART-RECV-a

## Amendment 2026-12-07: a hide switch and editable wording (the reversal trigger, in part)

- The owner asked what the website team should handle in the CMS for articles and approved two things. Everything else stays as decided above: articles are written, approved, corrected and taken down in the faculty portal, and the receiver is the only writer of their text.
- Hide switch: `articles.hiddenOnSite` (default false) and `hiddenNote` (a reason, required when hiding). Only a platform admin or a site manager may change them (collection `update` access and field-level locks: every other field is `update: none`, so an admin's edit of the text changes nothing). A hidden article leaves the list, its own page, the home band, the author and department strips, the sitemap and search. It is not unpublished: the portal still shows it as published and a portal re-send does not show it again (the receiver never writes these two fields). Showing it again is the same switch. Staff still see every row in Admin.
- Wording: a group `facultyArticles` on the `home-content` global (band heading with an Urdu line, Articles page heading, Articles page sentence). An empty box keeps the standard words. The Urdu line is only for the band heading: inner-page banners are drawn by the server in English on every page of the site today, so an Urdu page heading would be stored and never shown.
- Three-in, two-out (rule 9): this adds two fields on one collection and four on an existing global (no new collection, route or dependency). It removes the need for a SQL change to hide a mistaken article (the way the Sample articles would otherwise have to go) and the need for a code change to reword the band or page heading. A separate global was not added.
- Cost of reversal: Low: drop the six columns; nothing else depends on them.
- Prediction: ART-CMS-a. (Pinning and the picture were built later the same day, see the second amendment.)

## Amendment 2026-12-07 (second): pin to the home page, an article picture, a menu item

- The owner approved the two items left out above ("do theses") and the menu item. The portal and the receiver are unchanged: the portal still sends no picture and no pin, and a portal re-send never writes these fields.
- `articles.pinnedToHome` (default false): the website team ticks it and the article goes first in the home band. The band shows three cards: pinned articles first (newest pinned first), then the newest others. A hidden or taken-down article is never shown, pinned or not.
- `articles.picture` (upload to Media): shown on the band card (over the author's photo and initials), the Articles list card and the article page. The picture follows the Media rules already used for people photos: a safe address, a rights status that is not blocking (`unknown` is blocking), and the Media alt text (the article title when there is none). Without a picture the band shows the author's public photo, then initials, as before.
- Both fields are in the same staff-only set as the hide switch (Platform Admin and Site Manager; every other field stays locked). Changing either refreshes the public pages.
- Menu: "Faculty Articles" (`/articles`) is added under News and Events, after Announcements: in the standard menu in `site/content/nav.ts` (with a draft Urdu label) and, because production has a saved Admin menu that replaces the standard one, in that saved menu too (one row added in the live database on 2026-12-07, as the owner asked). A site that saves its own menu in Admin does not pick up later changes to `nav.ts`.
- Three-in, two-out (rule 9): two fields on one collection and one menu line; no new collection, route or dependency. It removes the need for a code change to feature an article and for a SQL change to give one a picture.
- Cost of reversal: Low: drop two columns and one menu line.
- Prediction: ART-CMS-b.

