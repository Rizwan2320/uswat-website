# Brief: axe on the public pages in CI (A4-z40)

Written 2026-12-01 by agent 4 (lanes P4, P5), branch `p5/axe-in-ci`, from `main` at a4e2fc6. Plan section 11, P6: "axe in CI on T1 to T9".

**Objective.** A change that breaks accessibility on a public page fails its pull request, instead of being found by a manual run weeks later.

**What exists today.** No CI step runs axe. I ran it by hand on 354 pages at two widths on 2026-12-01 (0 violations, `docs/evidence/p6-public-pages.md`) and the P3 agent ran it by hand on the admin (`docs/evidence/p3-axe-role-screens.md`). The `admin-e2e` job has no department, programme or news content, so it could not reach most public templates.

**Plan.**
- A new workflow `public-a11y.yml`: Postgres service, migrate, build, `seed:preview` with test-only passwords, start the site, run one Playwright spec. Runs only when a pull request touches the public site, the seeds, the spec, the workflow or the lockfile.
- A new spec `tests/e2e/public-a11y.e2e.spec.ts` with its own Playwright project `a11y` (so a plain `playwright test` does not run it without seeded data): axe-core with the WCAG 2.0, 2.1 and 2.2 A and AA rules, 25 pages (one or more per template) at 1366 and 390 px. Zero violations allowed, because the measured state is zero. A self-check in the spec injects three known defects and requires axe to report them, so a spec that silently checks nothing fails.
- `axe-core` 4.14.0 added to `apps/web` devDependencies (already in the lockfile through the lint plugin; same version, so no new code is downloaded).
- ADR-0033 for the dependency and the separate workflow.

**Not in this slice, on purpose.** Lighthouse CI: one run varies by about 10 points on a 2-core machine (A4-z36, A4-z38), so a score gate would fail at random. It needs repeated runs and a median, a separate decision. Screen-reader testing cannot be automated here.

**Three in, two out (rule 9).** In: one dev dependency, one workflow, one spec. Out: the manual axe runs I did with throwaway scripts, and the need for a person to remember to re-run them after each template change. The ADR carries the rest of the case.

**Paths touched.** NEW `.github/workflows/public-a11y.yml`; NEW `apps/web/tests/e2e/public-a11y.e2e.spec.ts`; `apps/web/playwright.config.ts` (one project added, one ignore pattern); `apps/web/package.json` and `pnpm-lock.yaml` (axe-core, a `test:a11y` script); NEW `docs/adr/0033-axe-in-ci.md`. No routes, schema or tokens.

**Risks.** (1) The workflow cannot be run before the pull request: the pull request itself is the first run, because the workflow's own path is in its trigger. (2) The page list uses slugs from the seed; if a seed changes, the spec fails loudly on a 404 (it asserts status 200). (3) CI minutes: about one more build per public-site pull request. (4) Axe finds about a third of problems; a green run is not an accessibility certificate.

**Gate.** The spec passes locally against a production build with the seeded scratch database, and its self-check fails when axe is blind; typecheck and lint pass; the workflow's first run on the pull request passes. The lead merges.
