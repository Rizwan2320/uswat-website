# ADR-0039 Faculty articles are a receive-only collection, not a governed record

- Status: Proposed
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
