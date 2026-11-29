# Brief: the emergency banner (landing page, step 8; plan section 5.4 "EmergencyBanner", section 5 globals)

**Branch:** `feat/emergency-banner`. **Owner request 2026-11-29:** carry on with the landing page from the admin; the emergency banner was the last item on the list.

## Objective
- Admin gains its own page, **Emergency banner** (a global, not part of Home page content). Fields: **Show the banner** (on/off, off by default), **Kind** (Notice, Warning, Emergency: three fixed looks from the brand colours), a short **Headline**, the **Message**, an optional **button** (text + link) and an optional **Hide it after** date and time.
- The banner sits above the utility bar on every page and scrolls away with the page (the header stays sticky below it). Nothing is drawn when it is off, has no message, or its "hide after" time has passed.
- With the banner off (the state of production after this step) every page is unchanged.

## Why its own global
Publishing is all or nothing per global. If the banner lived in Home page content, an urgent notice would also publish whatever half-finished home edits were waiting there. A separate global publishes alone and has its own history in the audit trail.

## Who may do what (plan 7.3: emergency notices are high-impact)
- Same roles as the home page, so there is one rule to remember: platform admin, site manager, approver and editor may save a draft; only an approver, site manager or platform admin may publish or take it down. A draft by an editor is the "second person" case; a site manager may approve their own change (plan table).
- The page is in the left menu for platform admin, site manager, approver and auditor; editors, contributors and programme coordinators do not see it (tidiness; the access rules decide).
- The public reads the published version only; drafts never reach a visitor.

## Rules when publishing
- If "Show the banner" is on, the message is required, and a "Hide it after" time must be in the future.
- The button needs both its text and a link; the link is a site path or http(s) (same check as the other home links, and again when drawn).
- Text is stored once, not per language, and shown as typed (the same limit as the other admin-entered home text).

## Paths
- CMS lane (new global, one additive migration): `globals/EmergencyBanner/{index,hooks}.ts`, `governance/emergencyBanner.ts`, `governance/staffAccess.ts`, `governance/adminMenu.ts`, `payload.config.ts`, `i18n/urWords.ts`.
- Main lane: `site/home/emergencyMap.ts` (pure mapper), `site/lib/emergency.ts` (reader, cached 60 s, refreshed by tag and path on every save), `site/components/EmergencyBanner.tsx` (+ small client part that hides it at the "hide after" time without a reload) and its CSS, `app/(site)/layout.tsx`.

## Accessibility and look
- A labelled region ("Emergency notice") with the headline in bold; the three kinds keep their meaning in words as well as colour (a visible word: Notice / Warning / Emergency). No autoplay, no animation, not dismissible.
- Colours: Notice = forest green, Warning = gold, Emergency = maroon, each with text that passes contrast. These are fixed in the code: a banner colour is a signal, not a theme.

## Tests and gate
Unit: the mapper (off, empty message, expired, safe/unsafe link, kinds, trimming). Integration: the getter returns the published banner, never the draft; an editor cannot publish; an approver can; publishing an active banner with no message or a past end time is refused, the same content saves as a draft; the public cannot read a draft; a save refreshes the tag and `/` layout once each; access matrix and menu visibility; Urdu coverage. Typecheck, lint, integration tests, build, 12 visual checks (unchanged: banner off), and the three looks screenshotted once by hand on desktop and phone width.
