# Campus status switch (brief)

**Objective.** A quick switch for "what is happening on campus today": Closed, Late start, Classes online, Exams in progress, Reduced services. Calmer than the emergency banner (which stays for security alerts and urgent news). One dropdown, an optional sentence, an optional "from" and "until" time. Owner request 2026-12-01 (item 2 of 9, built one by one).

**What a visitor sees.** Nothing while the status is "Open as usual" (the default). Otherwise one slim, calm strip under the emergency banner on every page: the status as a word (never colour alone), the sentence, "until Mon 8 Dec, 2 pm" when an end time is set, and an optional link. It hides itself at the end time without a reload. With no sentence typed, a plain standard sentence for that status is shown ("The campus is closed.").

**Not invented.** No real closure, date or reason is written anywhere. The standard sentences say only what the status word says. Screenshots use Sample text on a scratch database.

**Who.** Same rule as the emergency banner and home page: editors save drafts; approvers, site managers and platform admins publish and unpublish; auditors read. One rule to remember.

**Paths touched.** `governance/campusStatus.ts` (pure rules + view), `globals/CampusStatus/{index,hooks}.ts`, `payload.config.ts`, `governance/staffAccess.ts` (access row), `governance/adminMenu.ts` (reuse `bannerHidden`), one migration, `i18n/urWords.ts`, `site/content/i18n.ts` (status words), `site/home/campusStatus{Content,Map}.ts`, `site/lib/content.ts`, `site/components/CampusStatus{,.module.css}`, `app/(site)/layout.tsx`, tests (unit, integration, access matrix, role boards).

**Rules.** Times in Pakistan time as entered; first render equals server HTML; the browser hides it at the end time and shows a not-yet-started one when its start arrives. Cached pages are refreshed on every save. Colours come from the site tokens, no hex in CSS (stray-colours test).

**Risks.** Hydration, the access matrix test (new global needs a row), Urdu admin coverage test, migration chain, two strips stacked with the emergency banner on a phone.

**Tests.** Unit: window maths (before start, inside, at end, no times), defaults, unknown status, safe link. Integration: publish gate, restore gate, refresh tag, reader sees published only. Visual: Home baselines unchanged while "Open as usual".

**Gate.** CI green; screenshots (five statuses, desktop and phone, with and without the emergency banner) reviewed by the owner before merge.
