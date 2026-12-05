# Urdu for the fixed words on department and programme pages (brief)

**Objective.** Switching to Urdu changes the fixed words of a department page, a programme page, the main menu and the footer, not only the few it changes today. Owner choice 2026-12-05 (asked with numbers; chose "Labels, menus and footer", not the introductions and not everything).

**Measured before the work.** A department page (DCST) in Urdu mode: 357 text pieces, 49 in Urdu, 291 in English (1 313 words). A programme page (BS Computer Science): 291 pieces, 46 Urdu, 230 English (954 words). The 27 department profiles hold about 17 700 words of English and the 51 programme profiles about 26 000 more.

**In scope.** Fixed words: section headings and kickers, the in-page menu, hero buttons and stat captions, facts labels (Level, Duration), "not added yet" sentences, the draft note, the call-to-action, subheads (Vision, Mission, Programme coordinators), the news and events band, Sources headings, and every label of the main menu and the footer. Headings that carry a name ("About DCST", "Contact DCST") become a translatable pattern, `About {name}`, so the Urdu word order is the translator's.

**Out of scope, on purpose.** All profile prose (names, taglines, introductions, about, vision and mission text, laboratories, research, careers, FAQ, curricula, course names, person names and titles, tool names): it stays English until a translator is chosen. Sentences with a link inside them (three "not added yet" lines) and screen-reader labels (aria-label) stay English. Names of offices in the menu are drafts and need a native reader like every other Urdu string here.

**How.** `T` takes an optional `v` for `{name}` placeholders; `Band` takes `vars`; fixed text that was plain JSX is wrapped in `T`; the Urdu lines go in `site/content/i18n.ts` (duplicate keys fail the unit test). English output is unchanged byte for byte. No migration, no dependency, no CMS field.

**Risks.** A wrapped string that also shows profile text (a card title) falls back to English when it has no Urdu key: harmless. A key with a typo shows English: a test lists the keys the pages use and fails when one has no Urdu line. Machine Urdu for office names may differ from the university's official Urdu names.

**Tests.** Unit: the placeholder helper, English identical, every fixed key has Urdu and no duplicate keys. Browser: the same two pages in Urdu mode, counted again; screenshots in English and Urdu and on a phone.

**Gate.** CI green, owner approves the merge. Not run: native review.
