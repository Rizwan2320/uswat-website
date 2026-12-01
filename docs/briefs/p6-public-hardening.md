# Brief: public-page hardening, lane P5 (A4-z36)

Written 2026-12-01 by agent 4 (lanes P4, P5), branch `p5/public-hardening` from `main` at a4e2fc6. PRs #210 (heroes, cards, full names) and #213 (the same sections on every department and programme page) are merged. The owner agreed to hardening split by lane: each agent hardens its own surface and writes its own evidence; the lead owns whole-system items (headers, CSP, load, scans, threat model) and the G6 gate.

**Objective.** Evidence, over every public page and not a sample, that the public site is accessible, unbroken, usable by keyboard and fast enough on a phone; fix what it finds in my lane (public templates and content).

**Why now.** Every check so far covered 5 to 20 pages. The site has about 110 pages that all changed with the new hero. The plan's gate G5 asks for a crawler that finds no broken internal links and G6 asks for evidence files; there is no public-page evidence in `docs/evidence/`.

**Plan.**
1. A production build against a scratch database (a build has never been run on the current `main`).
2. Crawl: start at `/` and the sitemap, follow every internal link, check every page's status and every image; report 404s and broken images.
3. Accessibility: axe (WCAG 2 A and AA) on every page the crawl finds, at 1366 and 390 px, plus 1024 px on one page per template.
4. Keyboard pass, scripted: skip link, focus visible, tab order through header and menus, no trap, on one page per template.
5. Lighthouse on mobile (production build): home, a department page, a programme page, a news page.
6. The three stale e2e assertions (homepage title, "Inter" font, footer count on a 404 in dev); evidence files in `docs/evidence/`.

**Not in this brief (other lanes).** The admin and its API (CMS agent), the faculty portal (portal agent), security headers, CSP, rate limits, load tests, secret and dependency scans, the threat model (lead). No change to schema, tokens or routes.

**Three in, two out (rule 9).** No new dependency or feature in the site. Lighthouse and axe run from a scratch folder outside the repository; if one of them turns into a CI check it needs its own decision.

**Risks.** (1) The scratch database has little news, so list pages are mostly empty; findings on filled lists may be missed. (2) A production build needs every required environment variable; I use placeholders, so anything that talks to a live service is not exercised. (3) Lighthouse numbers vary by machine; I report the numbers and the machine, not a verdict. (4) Fixing a finding can touch a template the lead is editing; I keep each fix small and separate.

**Gate.** Zero broken internal links and images among the pages crawled (or each one fixed or listed with its reason); zero axe violations of impact serious or critical, and every other one fixed or listed; the keyboard pass written down page by page; Lighthouse numbers recorded with what was and was not run. The lead merges.
