# Event countdown and Add to calendar (brief)

**Objective.** An event page shows how long is left ("Starts in 12 days", "Starts tomorrow", "Starts in 40 minutes", "Happening now", "This event has ended") that stays right without a reload, and a visitor can add the event to their own calendar in one click. Owner request 2026-12-01 (item 4 of 9, built one by one).

**What a visitor gets.** On an event page: a calm countdown line, and two buttons while the event has not ended: "Add to Google Calendar" (opens Google Calendar with the event filled in) and "Download calendar file (.ics)" (works with Apple, Outlook and others). The file is made on request from the published event only.

**Data used (nothing new to enter).** Title, "Starts", "Ends" (the event's end time already required to publish), venue, summary and the page address. No new field, no migration.

**Not invented.** No event is created. The file holds only what the CMS record holds; a missing venue or summary is left out, not filled. Screenshots use Sample events on a scratch database.

**Rules.** Pakistan time for the words and day counts; the file and the Google link use exact UTC instants so every calendar shows the right local time; no end time means the file has no end (a calendar then treats it as a moment); first render in the browser equals the server HTML, then the clock re-checks every 30 seconds; text in the file is escaped and lines folded to the standard; a draft, an unpublished or archived event gives a 404, never a file.

**Paths touched.** `site/events/calendar.ts` (pure: countdown words, file text, Google link), `site/events/EventCountdown.tsx` (client), `site/events/EventActions.tsx`, `site/articles/ArticlePage.tsx` (events only), `app/(site)/(cms)/events/[slug]/calendar.ics/route.ts`, `site/content/i18n.ts`, tests. No admin or database change.

**Risks.** Hydration, file format mistakes calendars reject (line breaks, escaping, folding), timezone slips, a route that leaks a draft, cached page showing a stale countdown.

**Tests.** Unit: countdown words at each boundary (days, tomorrow, minutes, now, ended, midnight Pakistan), file text (CRLF, escaping of commas, semicolons, backslashes and newlines, folding at 75 octets, UTC stamps, no end), Google link. Integration: the file route serves a published event, 404 for a draft and for a missing event. Visual: Home baselines unchanged (no change to home).

**Gate.** CI green; screenshots (event page upcoming, today, now, ended) reviewed by the owner before merge. The .ics is checked with a parser, not only by eye.
