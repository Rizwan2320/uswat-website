# Before launch: what is still open

Written 2026-12-01 by agent 4 (lanes P4 and P5), from the state of `main` at a4e2fc6, plus pull requests #215 and #218 (open when this was written). Every line is something I saw in the code, the status log or a test run; none is a guess about what the university wants. Tick a line when it is done and say who did it.

## A. Needs the owner (content and decisions)

Most of these are entered in the CMS dashboard, not in code.

- [ ] **Phone numbers and e-mail addresses for each department.** The department page already shows them from the CMS. DCST has no real ones yet (the seed holds a placeholder address ending in `.invalid`, which the page hides). Enter them in the department record. Phones need item B3 first.
- [ ] **Photographs.** The alumni cards on the home page and on department pages have empty picture areas until photos are uploaded. The same goes for department and programme pictures the departments want to replace.
- [ ] **A social-card image.** Links to the site shared on WhatsApp, Facebook or LinkedIn use `public/website-template-OG.webp`, the Payload template's picture. Send one image (1200 by 630 px is the usual size) and the lead swaps it in.
- [ ] **Each department reviews its own page.** The laboratories, research areas, careers and study plans on the draft department and programme pages are illustrative text the faculty has not reviewed; the page says so at the bottom. The sections are the same on every page, so every department can make the same kinds of change.
- [ ] **News and notices: write an excerpt.** An article without an excerpt has no search description (Lighthouse flagged the sample news item).
- [ ] **Special days.** 14 fixed-date days are saved as drafts (14 August, 23 March, 25 December, and others). None is published. Edit the text, add photos if wanted, publish the ones that should run. Eid, Ashura and 12 Rabi ul Awal are moon-based: schedule them one at a time.
- [ ] **Look at the new admin screens live.** The admin redesign was merged without the owner seeing it.
- [ ] **Open decisions the code marks `TODO(content)`:**
  - Main campus address: "Odigram" (mockup) or "Charbagh" (the university's own news page). `site.ts`.
  - The verified map pin for the campus. `site.ts`.
  - Where "Student Services" should lead. `portals.ts`.
  - Which page the Campus Management System link should open. `site.ts`.
  - The faculty portal address: it runs on a Vercel address until the university gives a subdomain of its own. `site.ts`.
  - The real deadline of the next intake; until set, the home page says "Admissions Fall 2026 Closed". `admissions.ts`.
- [ ] **Pages not built on purpose, waiting for a source:** Institute of Cultural Heritage, Tourism and Hospitality (the lead redirects it today); Faculty of Life Sciences (no source page found); Shangla campus computer page (the two sources disagree). Master's, MPhil and PhD stay a section of each department page (listing at `/academics/postgraduate`), by the owner's decision.

## B. Needs the lead or the CMS agent (code, schema, routes, settings)

- [ ] **B1. Remove `noindex, nofollow` at launch** (`robots: { index: false }` in `src/app/(site)/layout.tsx`). Until then Lighthouse SEO is 61 to 69 on every page.
- [ ] **B2. The `/contact` link in the seeded home page** (`endpoints/seed/home.ts`) points to a route that does not exist. The contact directory is `/contact/directory`. (The dead crumb on the directory page itself is fixed in #215.)
- [ ] **B3. Add a `phones` field to Departments**, with a migration (a list of `{number}`, like the Offices collection). The department page already reads it. Schema and migrations are not mine to edit.
- [ ] **B4. Apply the seeds and route-map rows** for the department and programme pages that the CMS dashboard now expects.
- [ ] **B5. Unknown one-segment URL returns 500, not 404, when the database is down** (seen once; the CMS slug lookup throws). Decide if that matters.
- [ ] **B6. Merge #215** (crawl, accessibility, keyboard, Lighthouse, stale e2e specs, page titles) **and #218** (visual baselines). #218's baselines depend on the machine's fonts and, for the home and news pages, on the day the preview data was seeded (8 of 24 failed on data seeded one day later); CI does not run the visual project. The lead chooses how to make them stable (see the comment on #218).
- [ ] **B7. Other lanes' hardening** (roles, rate limits, audit log, admin accessibility; portal authorisation, uploads, forms; headers, CSP, load, scans, threat model, gate G6). I proposed that split; the plan does not assign it.

## C. Not tested at all

Screen reader, 200% zoom and forced colours, Firefox and Safari, Lighthouse on the live site, a repeated Lighthouse run on a quiet machine (one run varies by about 10 points). Reasons are in `docs/evidence/p6-public-pages.md`.
