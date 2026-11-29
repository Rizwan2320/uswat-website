# Brief: "Our Alumni" cards from the CMS (landing page, step 7)

**Branch:** `feat/home-alumni`. **Owner request:** make the whole landing page controlled from the admin; the alumni showcase is the next part after the navigation.

## Objective
- Admin, Globals, Home page content gains **Our Alumni**: a heading, the sentence under it, and up to 6 cards. Each card: photograph (upload), name, department, year, thesis or research title, one-sentence summary, optional link to the work.
- Cards the editor enters replace the three sample cards entirely, so a sample is never shown next to a real graduate. They carry no Sample tag. With no usable card the samples and their tag stay.
- A card with a link is one link (a page on this site, or https). A card without one is shown as a plain card, with no "Read the work" arrow.
- The "View all alumni research" link goes to the sample research list, so it is shown only with the samples.

## Paths
- CMS lane (one migration, additive and reversible): `globals/HomeContent/index.ts` (group `alumni`), `globals/HomeContent/hooks.ts`, `governance/homeContent.ts` (`ALUMNI_WORKS`, `alumniPhotoIds`, `alumniPhotoProblems`), `i18n/urWords.ts`.
- Main lane: `site/home/homeMap.ts` (`toAlumni`), `site/lib/content.ts` (`getAlumni`), `site/components/AlumniShowcase.tsx`.

## Rules
- Only the published version reaches visitors; drafts never do.
- Publishing needs each card's photograph to have alt text and a recorded rights status (the same rule as the slides and the Vice Chancellor's photograph), and a link to be a site path or http(s) address.
- A card with no usable photograph, name or title is left out, not patched with a sample.
- Entered text is the university's own and carries no source line; the admin's version history records who changed it. Enter only graduates who agreed in writing and whose work the department confirmed (said in the field description).
- Stored once, not per language; the home page reads the default language only.
- Not covered: the research list page (`/alumni/research`) and each work's own page still read the sample file. Real works need their own record (a later step); until then give each card a link to where the work lives.

## Tests and gate
Unit (`toAlumni`): nothing entered keeps the samples; entered cards replace them in order, without the tag; incomplete rows are dropped; unsafe links are dropped; meta line with only a department, only a year, both. Integration: the getter returns the published cards and never the draft; clearing them returns the samples; publishing refuses a photo without alt text or rights and a bad link. Urdu coverage. Typecheck, lint, integration tests, build, 12 visual checks, and the filled section looked at once by hand.
