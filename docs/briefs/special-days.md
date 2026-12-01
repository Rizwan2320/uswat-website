# Special days (brief)

**Objective.** A temporary layer on top of the normal site, run from the admin. Nothing is hard-coded: staff enter each day, and the site returns to normal by itself when it ends. Owner request 2026-11-29; owner choices the same day: pre-fill only the fixed-date days (as drafts with sample greeting text), a "repeats every year" switch for fixed dates, and a muted look for Quiet days.

**Three levels.**
- Major (Eid ul Fitr, Eid ul Adha, 14 Aug, 23 Mar, 25 Dec): greeting slide placed first in the hero, a thin ribbon under the top bar, an optional short popup (once per visitor per day), a themed footer line.
- Standard (5 Feb, 28 May, 6 Sept, 9 Nov, 12 Rabi ul Awal, World Teachers' Day, International Literacy Day, International Mountain Day, Environment Day): one greeting slide; a slim ribbon only if ribbon text is filled in; an optional link to a news post.
- Quiet or solemn (16 Dec, 8 Oct, 11 Sept, Ashura, national mourning): no festive graphics, no popup, no footer line; a calm message ribbon and slide, and a muted look (softened photos). A Quiet day that overlaps others wins and hides their festive parts.

**Moon-based days.** Eid, Ashura and 12 Rabi ul Awal are one-off entries with their own start and end and a "Tentative" tick until confirmed. They are not pre-filled and no date is invented.

**Paths touched.** `src/governance/specialDays.ts` (pure rules), `src/collections/SpecialDays*.ts`, `payload.config.ts`, `governance/staffAccess.ts`, `governance/adminMenu.ts`, one migration, `i18n/urWords.ts`, `site/home/specialDaysMap.ts`, `site/lib/content.ts`, `site/components/{OccasionRibbon,OccasionPopup,Hero,HeroCarousel,Footer}`, `app/(site)/layout.tsx`, `design/site.css`.

**Rules of the design.** Editors save drafts; approvers, site managers and platform admins publish (same as the emergency banner and home page). Times are Pakistan time (UTC+5). The cached pages are re-checked in the browser, so an ended day disappears without a reload; a day that starts appears within the page cache time (up to 5 minutes) unless someone saves it, which refreshes every page at once. Default look with no day active must not change at all.

**Risks.** Hydration mismatch (decide "now" on the server, hide in the browser only); the hero's per-slide buttons (greeting slides may carry none); Urdu coverage tests; the access matrix test (new collection needs a row); migration chain (fresh database, snapshot probe).

**Tests.** Unit: window maths (yearly, one-off, leap day, year end, Pakistan time), priority and Quiet-wins, publish problems. Integration: access, publish gate, restore gate, revalidation. Visual: home baselines unchanged with nothing active; screenshots with a Major, a Standard and a Quiet day active.

**Gate.** CI green; screenshots reviewed by the owner before merge (owner's instruction 2026-11-29).

**Not in this slice (owner: "for later").** Social post image, email or SMS template, click analytics.
