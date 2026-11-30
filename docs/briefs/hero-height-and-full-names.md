# Brief: shorter heroes and cards, full programme names (A4-z33)

Written 2026-11-30 by agent 4 (lanes P4, P5), branch `p4/hero-height-and-card-names`, from `main` at fa38542. PR #208 was merged on 29 November. The owner looked at `uswat-website.vercel.app/academics/departments/dcst` and sent four screenshots with three requests.

**Objective.**
1. The hero (the dark band with the title and the statistics card) is 20% shorter, on every page that uses it.
2. The programme cards and the laboratory cards on department pages are shorter.
3. A programme is written with its full name ("BS Computer Science"), not "BS CS" in a card title or "DS" in the programme hero, on every department and programme page.

**What the code does today.**
- The hero band's height is `min-height` plus a bottom padding of 80px (517px at 1366 wide). Pages without a statistics strip (news, notices, listings) use a lower minimum (336px).
- A card picture has a 3:2 ratio (256px tall at 1366 wide) in a card 471px tall.
- Only the five DCST programme profiles (CS, SE, IT, DS, AI) have no `name`. The code then falls back to `BS <shortName>` (cards, tab title) or to the short name alone (programme hero, "About DS"). Every other programme profile already has a full name. The seed has the full names, but it never renames a record that exists, so an older record can still hold "BS CS".

**Plan.**
- `Academics.module.css`: hero minimum height and bottom padding together at 80% of before (414px at 1366, 384px at 1024); the no-strip band at 80% (270px, 248px). 12px of clearance stays between the buttons and the statistics card. On a phone the text sets the height, so only the paddings and the gap between text lines give way.
- Cards: picture ratio 2:1, crop weighted to the top so the symbols at the bottom of the pictures stay whole, a tighter card body.
- `name` on the five DCST profiles. A helper, `programmeDisplayName`, prefers the profile's full name when the stored name is missing or only the abbreviation, and keeps a name an editor wrote on purpose. It is used where the stored name becomes a card (`toProgrammeCard`: department pages, programme index, campus pages), on the programme page and in its tab title.

**Not done, on purpose.** No change to the stored records or the seed (the code fix covers the records the live database already holds). No change to the home page or to the one-photograph layout itself.

**Three in, two out (rule 9).** No new dependency, style or route. One small helper and one unit test; it removes the need to rename old records by hand in the CMS and the fallback to a bare abbreviation.

**Paths touched.** `Academics.module.css`; five programme profiles (`cs`, `se`, `it`, `ds`, `ai`); NEW `programmeName.ts`; `RichDisciplinePage.tsx`; `organisation/shape.ts`, `organisation/routes.tsx`; NEW `tests/unit/programmeName.unit.spec.ts`. No routes, tokens or schema.

**Risks.** (1) On phones the cut is smaller than 20%, because the text sets the height; this is reported, not hidden. (2) A narrower picture crop can clip art. (3) Importing the profiles into `shape.ts` must not create an import cycle (checked: no profile imports it). (4) A page with a long title stays taller than the 20% target, because the text needs the room.

**Gate.** tsc, eslint, unit tests; heights measured at 1366, 1024 and 390 px; overflow, broken-image and one-`h1` checks on every department page, every programme page and the listing pages at the same three widths; screenshots of the DCST page, a programme page and a phone view. The lead merges.
