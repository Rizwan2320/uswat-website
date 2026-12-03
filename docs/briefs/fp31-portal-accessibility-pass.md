# FP-31 brief: accessibility pass over the faculty portal (portal lane)
Written 2026-12-03, before any run. Owner: Rizwan Khan ("go ahead", after the options of 2026-12-01). Agent: FP. Branch `fp/portal-a11y` (stacked on `fp/access-review`, PR #234).

## Objective
Judges assess design and every feature, and an accessibility finding in front of them costs more than most bugs. The portal has never been checked as a whole: the earlier axe check (2026-11-22) covered the admin screens. Find what is wrong on every portal screen, fix what is in the portal lane, and say plainly what is not fixed.

## Method (what counts as "checked")
1. **Automatic:** axe-core (WCAG 2.0/2.1 A and AA rules plus best practice) in a real browser on a production build, on **every portal page**, signed in as the role that can open it (faculty, head, Registrar), at 1280 px and 390 px wide, with the seeded Sample data. Each page is reached in the states a judge sees: empty, filled, error where cheap to reach. axe-core is installed outside the repo (scratch), so no dependency is added (rule 9).
2. **Keyboard:** for the main flows (sign-in, article editor, review, access review, Registrar invite) press Tab through the page and record, for each stop, whether it has a visible focus indicator and whether the order matches the reading order; then operate the flow with the keyboard alone.
3. **Reflow and zoom:** no sideways scroll at 320 px wide (WCAG 1.4.10) on every page; text can be enlarged to 200% without loss (browser zoom setting emulated by a larger default font size).
4. **Reduced motion:** the stylesheet respects `prefers-reduced-motion`.
5. **Not done by a person with a screen reader.** I cannot do that; it is stated as not run.

## Paths touched (portal lane only)
`apps/web/src/modules/portal/**` (components, copy, `portal.css`), `apps/web/src/app/(portal)/**`, tests for what is fixed, `docs/evidence/FP31/**` (script, results, shots), this brief, `docs/STATUS.md`, `docs/predictions.md`. Not touched: the public site, Payload's admin, the design tokens file (a contrast problem in a token is reported to the lead, not edited).

## Risks
- A "fix" that changes how the screen looks to a judge. Each fix is the smallest that passes, and screenshots before and after are kept for any visible change.
- axe cannot judge contrast on gradients, images or hidden states, and says "incomplete" for them: those are listed, and checked by computing the colours by hand where I can.
- Findings in the shared header or footer that come from the lead's tokens or components: report, do not edit.
- Fixing too much at once: one commit per kind of finding, each with its test.

## Tests and gate
A permanent guard: a Playwright-free unit test for what can be checked without a browser (every form control has a label, every `img` has `alt`, headings do not skip a level in the page templates' static markup is not feasible; so the guard is the walk script plus a short unit test for any helper I add). Gate: the walk reports zero axe violations of impact serious or critical on every portal page at both widths, every remaining finding is listed with its reason, tsc, eslint, unit and integration tests pass, build passes.

## Not in scope
Urdu right-to-left layout of the portal (it is English only), the public site, Payload's admin screens, PDF output of the CV, a screen reader.
