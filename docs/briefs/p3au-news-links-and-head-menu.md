# Slice 3au: news, notices and events per department and programme; a head's menu (2026-11-28, P3 lane)

**Objective.** News, notices and events belong to a department or a programme, reach that page, and are linked for a head or coordinator without a step they could forget. A department head's menu shows what a department head uses.

**Paths touched.** `collections/academics/links.ts` (fields and the `beforeValidate` hook), `postTypes.ts`, `Notices.ts`, `Events.ts`, `Posts/index.ts`, migration `20261129_070414_news_links_to_department_programme`, `payload-types.ts`, `site/academics/feed.ts`, `site/organisation/routes.tsx`, `admin/PageNav/` (menu rule), `i18n/urWords.ts`, tests, docs.

**Rules.**
- The link is filled in only on create, only when empty, only when clear: a coordinator of exactly one programme gets the programme and its department; a head whose office owns exactly one department gets it. Anything else is left for the person.
- Department page: items tagged with its tag, or linked to the department. Programme page: items linked to the programme, and items linked to its department with no programme. Items for another programme of the department stay off it.
- The lookup in the hook is made as the system and reads only ids; a failure never blocks a save.
- Menu: only a head who has a department page gets the tidy menu (a style rule keyed on the page link). An office head with no department page, such as the Registrar, keeps everything.

**Not changed.** Access rules, the sample articles and their tags, the office pages.

**Risks.** 10 new columns on 6 tables; the lead applies the migration. The feed is cached for 5 minutes, so a new notice reaches a page after that. The cache key must hold both ids (it did not at first; found in the browser).

**Tests.** Integration: links filled in (head, coordinator, kept choice, no fill for an editor without a programme, a head of two departments and the admin; news too), feed by department and programme including a sibling programme and another department. Unit: menu marker. Browser: both menus, both create forms, three public pages.

**Gate.** Lead merges the PR after CI.

## Layout finding (found by the browser job on PR #198)

Two top-level relationship fields (Department and Programme) placed in the sidebar of Notices and Events made the "Ownership and approval" group render with no fields at all (no console error, no server error). Either field alone was fine, and so was the News form, where both sit inside a tab. Wrapping the two in one collapsible ("Department and programme", open) fixes it; field names and data paths are unchanged, so the database and the feed are not affected. The root cause inside Payload was not found. The browser job (`editor-flows`, `urdu-admin`) is the guard; the integration tests cannot see it.
