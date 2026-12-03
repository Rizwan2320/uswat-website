# Slice 3bd: an Accounts section in the side menu, with a page dropdown for each kind of account

**Lane:** P3 accounts and access (`apps/web/src/governance/**`, `src/admin/**`, the Users collection, one migration), tests. Stacked on slice 3bc (PR #233).
**Asked by the owner (2026-12-03):** in the dashboard menu there should be an **Accounts** section with three parts:
1. create an account for a **head of department or office**, with every department and office page in a dropdown;
2. create an account for a **programme coordinator**, with every programme page in a dropdown;
3. create an account for a **contributor**, where the admin assigns specific pages from a dropdown.
Everything should be presented smoothly; all the pages already exist.
**Owner's answers to two questions (chat):** an assigned contributor **edits those pages as drafts**; the dropdown lists **all pages**.

## What exists today (read, not assumed)
- The account form already has a header (`AccountFor`) that fills role, offices and programmes from `?for=head:ID` or `?for=coordinator:ID`. It needs an id, so it works only from a dashboard button.
- A contributor can edit **only drafts they created** (`NOT_YOUR_DRAFT` in `policy.ts`), and reads only what they created (`scopeFilter` in `access.ts`). There is no way to give a contributor a page. That is the one new rule in this slice.

## Changes
1. **Menu:** a server component in the left menu, for platform admins only, with an "Accounts" heading and three links that open the new-account form as `?for=head`, `?for=coordinator`, `?for=contributor`. The existing "Users" list stays where it is.
2. **Form:** `?for=<kind>` with no id fills in the role and shows a dropdown at the top of the form.
   - Head: every named department and office, a draft marked as such. Choosing one sets Offices to that page's owner office.
   - Programme coordinator: every named programme, grouped by department. Choosing one sets role, office and programme.
   - Contributor: every page of the page types below, grouped by type, several can be chosen.
3. **Contributor pages (new):** a field `pages` on Users (many, of nine types: departments, programmes, offices, pages, posts, notices, events, jobs, tenders), set by a platform admin only, shown only for the Contributor role. One migration adds the columns to `users_rels`.
4. **Rules:**
   - A contributor may read and save drafts of an assigned page, **including a draft revision of a live page**, the same way an editor does.
   - Still not allowed: submit for review, approve, verify, publish, archive, delete (unchanged), or touch any page not assigned.
   - `posts`, `pages` and the post types start passing their slug to the read filter, which is how a per-page filter knows which collection an id belongs to.

## Not in scope
- Globals (Home page content, Header, Footer, banners) are not records, so they cannot be assigned. Said on screen.
- Heads do not assign pages to contributors (admin only, as asked).
- The shared owner office of the 8 Sample departments is a data fix still waiting for the owner's yes.

## Risks
- Access rules are the sensitive part: a wrong filter shows a contributor something they should not see. Pure unit tests for the rule tables, an integration test through Payload (assigned page reads and saves; other pages do not), and an e2e as a real contributor.
- A new migration on a shared database. Written to add nullable columns only; run first on a scratch database; not run on Neon (the lead deploys migrations).
- Polymorphic relationship values have two shapes (id or populated record); parsing handles both and drops anything else.

## Tests and gate
Unit: page keys and parsing, `scopeFilter`, `evaluateUpdate` and `checkDelete` for assigned contributors, `parseFor`. Integration: through Payload. E2E: menu entries, each dropdown, creating each kind of account, and signing in as the contributor. Gate: tsc, eslint, unit, integration and the new e2e green locally and in CI.
