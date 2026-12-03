# FP-32 brief: lock the forms until the page is ready, and look at Urdu in the browser (portal lane)
Written 2026-12-03, before any run. Owner: Rizwan Khan ("go ahead", after the options of 2026-12-01). Agent: FP. Branch `fp/editor-hardening` (stacked on `fp/portal-a11y`, PR #237).

## Objective
1. **A person who types before the page has finished loading must not lose or scramble their text.** In FP-28 my browser walks sometimes produced merged text (typed text inserted at the start of the old text). I traced it to typing before hydration and worked around it in the test, not in the product. A slow phone on a slow connection is exactly where a real author hits it, and a judge on hotel Wi-Fi may. Fix it in the product: the form's fields are disabled until the page is ready, with a clear state, and the test marker comes from the same signal.
2. **Urdu in the comparison view, seen in a browser.** FP-28 tested Urdu text in the diff, the review and the editor only in unit and integration tests (right-to-left markers, word diff on Urdu text). Nobody has looked at it. Make an Urdu article go through write, send, ask for changes, edit, send again, and look at the editor, the author's comments, the history and the head's "what changed" in a browser, and fix what is wrong in the portal lane.

## Paths touched (portal lane only)
`apps/web/src/modules/portal/useHydrated.ts` (new, a few lines), `articles/ArticleEditor.tsx`, `accessReview/ReviewForm.tsx`, `articles/ArticleReview.tsx` (the decision form, if the same fault is there), `portal.css` (the disabled-until-ready look and any right-to-left fix), `copy.ts` (one status word), tests, `docs/evidence/FP32/**`, this brief, `docs/STATUS.md`, `docs/predictions.md`. Not touched: public site, schema, tokens, the lead's pages.

## Risks
- Disabling fields until the page is ready makes a flash of greyed fields on every load. The lock must be short and look like loading, not like a fault.
- A slow or failing script leaves the form disabled for good. Without script the editor cannot work anyway (autosave and send are script), but it must say so: the form shows "Loading the editor" while locked and a line for people without script.
- Replacing the `data-ready` marker (set by a ref callback) could break every walk that waits for it; keep the same attribute and value, derive it from the new signal.
- Urdu: fixes could change how English articles look. Check one English and one Urdu article after any CSS change.

## Tests and gate
Before and after on the same build conditions: 20 loads of the editor with the CPU throttled six times, a fill issued the moment the page is requested, then compare the final value with what was typed. Predicted before: some fail; after: none. A unit test that the SSR markup of the editor has its fields disabled (rendering on the server is what a person sees first). Urdu walk in a browser with screenshots, read by eye, and direction checked by computed style. Gate: 20 of 20 clean after the fix, Urdu views correct or each defect listed, tsc, eslint, unit tests, build.

## Not in scope
Urdu interface text for the portal (English only), changing how the diff splits words, spelling variants of Urdu letters (Arabic and Persian forms of the same letter show as changes, which is correct), the public site.
