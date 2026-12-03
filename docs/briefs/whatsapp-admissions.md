# "Ask admissions" WhatsApp button (brief)

**Objective.** A visitor taps one button on any page and lands in WhatsApp with the university's admissions number and a first message ready to send. Owner request, item 8 of 9.

**The fact problem, stated first.** The repo holds no WhatsApp number for admissions. The only numbers on file are landlines (0946-…), which are not WhatsApp. A made-up number on the button would put a stranger's phone on the university's pages, so the button **draws nothing until Admissions publishes a confirmed number**. That is a safety rule, not a gap: with nothing published the site looks exactly as it does today.

**What changes.**
- New admin setting **Admissions contact** (a global with drafts, beside Campus status): WhatsApp number, the first message, an optional "when we reply" line, **where the number was confirmed** and **the date it was confirmed** (the plan requires a source and date for every institutional fact).
- The number may be written `+92 300 1234567`, `0092…`, `923001234567` or a local mobile `0300 1234567`; it is stored as typed and turned into the digits WhatsApp's link needs. A landline-looking local number (`0946-…`) is refused, because it would be read as a mobile and dial a wrong number.
- Publishing is the same gate as the Emergency banner and Campus status: approver, site manager or platform admin. An editor saves a draft. Publishing a number without a source and a date is refused with a plain message. Clearing the number and publishing takes the button down.
- On the site: a fixed pill "Ask admissions" at the bottom corner of every page, a plain link to `https://wa.me/<number>?text=<first message>`, opened in a new tab (no script). Hidden when printing. Urdu label (draft). The "when we reply" line shows under the label.
- Nothing is drawn for a number that is not usable or has no source, even if someone saved it.

**Not invented.** No number, no hours, no wording about response times: all of it comes from the office. The default first message is a plain greeting the visitor can edit before sending.

**Rules.** Read without a user and without drafts, so only the published version reaches a visitor. Cached 60 s, refreshed on every save (tag `global_admissions-contact`). A migration adds the two tables; nothing existing changes.

**Paths.** `src/governance/admissionsContact.ts`, `src/globals/AdmissionsContact/{index,hooks}.ts`, `src/site/home/admissionsContact{Map,Content}.ts`, `src/site/components/AskAdmissions{.tsx,.module.css}`, `src/site/lib/content.ts`, `app/(site)/layout.tsx`, `payload.config.ts`, `governance/staffAccess.ts`, `i18n/urWords.ts`, `site/content/i18n.ts`, migration `20261203_092806_admissions_contact`, tests.

**Risks.** The button covering page content on a small phone or over the footer; a wrong number being published (mitigated by source, date, approver gate and a test of the number rules); the Next dev badge or another fixed element overlapping; Urdu (right-to-left) corner placement.

**Tests.** Unit: number forms and refusals, link building, publish problems, what the site draws. Integration (real Postgres): who may publish, what the public can read, what is refreshed on save, the access matrix and role menu rows. Browser: screenshots of the button English, Urdu and phone with a Sample number on a scratch database only.

**Gate.** CI green; the owner reviews the screenshots before merge. The button stays invisible on production until the owner's office publishes a confirmed number.
