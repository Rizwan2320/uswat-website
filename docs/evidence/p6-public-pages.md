# P6 hardening of the public pages: evidence

Agent 4 (lanes P4, P5), 2026-12-01. Brief: `docs/briefs/p6-public-hardening.md`. Predictions and actuals: `docs/predictions.md` rows A4-z36, A4-z37, A4-z38. Everything below ran against a **production build** (`pnpm build`, `pnpm start`) of branch `p5/public-hardening` (main a4e2fc6b plus the changes listed at the end), with a scratch Postgres 16 database and placeholder secrets. Nothing touched the live university site, Odoo, DNS or real data.

Machine: 2 cores, 8 GB, headless Chromium 1243 (Playwright), Lighthouse 12.8.2 (mobile, simulated throttling). A shared box: Lighthouse scores vary by about 10 points between identical runs (see below).

## 1. Crawl of internal links and images

Method: breadth-first crawl from the 107 department, programme and list pages, following every internal link and checking every `<img>`.

| Result | Count |
| --- | --- |
| Pages crawled | 355 |
| Pages returning 200 | 354 |
| Redirects | 0 |
| Broken internal links | **1**: `/contact` (404), linked from the breadcrumb of `/contact/directory` |
| Images checked | 149 |
| Broken images | 0 |

Fixed: the "Contact" crumb on the directory page is now plain text (there is no `/contact` page; routes belong to the lead). Not changed, reported: `endpoints/seed/home.ts` seeds a home-page link to `/contact`, so the seeded home page can carry the same dead link.

By section: academics 248, administration 34, people 15, events 8, news 7, notices 7, jobs 5, tenders 5, alumni 4, campuses 3, about 2, admissions 2, home 1, academic calendar 1.

## 2. Accessibility (axe-core 4.14.0, WCAG 2.0, 2.1 and 2.2 A and AA)

All 354 crawled pages at 1366 px and at 390 px: **708 runs, 0 errors, 0 violations** of any impact.

Check that the check works: the same configuration run on `/about` with three defects injected (an image without alt text, a button without a name, grey text on white) reported `image-alt`, `button-name` and `color-contrast`. Automated axe finds about a third of accessibility problems; it does not replace a screen-reader test, which was **not run**.

## 3. Keyboard pass

Ten templates (home, department, programme, news list, notices, people, contact directory, search, departments list, 404) at 1366 and 390 px: first Tab stop is "Skip to content" on every page and Enter moves focus into the main content; every focus stop has a visible indicator; no focus trap (Tab leaves the page within 70 stops on every page); desktop menu buttons open with Enter and close with Escape; on a phone the drawer takes focus and Escape returns it to the menu button.

One apparent miss, checked by hand and not a defect: the people search input has `outline: none`, but its wrapper shows a 3 px gold ring through `:focus-within`.

## 4. Lighthouse (mobile, production build, one run each unless stated)

| Page | Performance | Accessibility | Best practices | SEO | LCP |
| --- | --- | --- | --- | --- | --- |
| Home | 89 | 100 | 100 | 69 | 3.4 s |
| Department (DCST) | 82 | 100 | 100 | 69 | 3.8 s |
| Programme (BS Computer Science) | 90 | 100 | 100 | 69 | 3.4 s |
| News item (sample) | 98 | 100 | 100 | 61 | 2.1 s |

SEO is below 100 for one deliberate reason: every page carries `noindex, nofollow` (`robots: { index: false }` in the site layout, a pre-launch setting). The lead removes it at launch. The news item also lacks a meta description because the sample article has no excerpt.

The largest image (department hero, home carousel) had no `fetchpriority=high`. I added it to the department and programme hero only. Department page after: 88, 91 (LCP 3.7 s, 3.3 s), audit passes. The home carousel change was tried and **reverted**: home scored 82, 84, 78, 77 with it and 77, 90 without it, so the change shows no measurable effect and the spread is noise. Treat all Lighthouse performance figures here as indicative, not as a gate: a gate needs repeated runs on a quiet machine or a hosted lab.

## 5. End-to-end specs that were stale

`frontend` and `shell` specs, run against the production build: 9 of 9 pass. Changes: the homepage spec checks the real title and h1 (it asserted the Payload template's); the shell spec expects Lato (the site font since 27e7f13) and counts the site footer only. In `next dev` the 404 page showed two footers because the dev overlay adds one; that selector is not tested in dev (not run).

## 6. Found and fixed on the way

The tab title and social card of every CMS page without its own meta title read "Payload Website Template" (`utilities/generateMeta.ts`, `utilities/mergeOpenGraph.ts`). They now use the site name and tagline; a unit test (3 tests) failed before and passes after. The social image is still the template's picture (`public/website-template-OG.webp`): needs an image from the owner.

## 7. Not run, with the reason

- Screen-reader test, 200% zoom and forced-colours pass: no screen reader in this workspace.
- Lighthouse on the live Vercel site: the workspace network allowlist does not reach it, and the rule is not to test the live site.
- Cross-browser (Firefox, Safari): only Chromium is installed.
- Load test, security headers and CSP, threat model, admin and portal hardening: other lanes.

## 8. Observation for the lead

With the database unreachable, an unknown single-segment URL (`/this-page-does-not-exist`) returns 500, not 404, because the CMS slug lookup throws. Seen once when the scratch database stopped; not investigated further.

## Changes in this branch

`site/directory/Directory.tsx` (crumb), `site/academics/blocks.tsx` (`fetchPriority="high"` on the hero), `utilities/generateMeta.ts`, `utilities/mergeOpenGraph.ts`, `tests/unit/generateMeta.unit.spec.ts` (new), `tests/e2e/frontend.e2e.spec.ts`, `tests/e2e/shell.e2e.spec.ts`. tsc clean; eslint no errors; 1,521 unit tests pass (114 files).
