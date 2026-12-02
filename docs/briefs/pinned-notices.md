# Pinned notices that expire (brief)

**Objective.** An important notice (admissions, closure, exam datesheet) stays at the top of the Notices list and of the home page notices box, marked "Pinned", until a date the editor chooses, then drops back into normal date order by itself. Owner request 2026-12-01 (item 3 of 9, built one by one).

**What already exists, and is not the same thing.** Every record has "Keep in current lists" (`governance.pinned`, reviewers only): it only stops a notice leaving the current list after 90 days. It never moves anything to the top. The new switch is separate and says so in its label, so staff do not confuse the two.

**New fields (Notices only).** "Show at the top of the list" (checkbox, default off) and "Keep at the top until" (optional date and time, Pakistan time). Empty date means until someone unticks it. Up to three pinned notices are shown (the newest three); a fourth waits in normal order.

**Rules.** Pinning never publishes anything (it needs the same publish approval as the notice). A notice that is archived, expired or aged out is not shown even when pinned. After "until" the notice returns to its normal place with no one doing anything. Pages are cached for 5 minutes, so the drop-back can take up to 5 minutes (same bound as every list).

**Not invented.** No real notice is pinned. Screenshots use Sample notices on a scratch database.

**Paths touched.** `collections/Notices.ts` (two fields), `governance/pinning.ts` (pure rule: which pinned notices are active), `site/articles/{where,queries,config}.ts` (select, pinned query, flag on items), `site/home/{map,cms}.ts` and `content/types.ts` (flag on feed items), the list page and the home notice box (a "Pinned" label, word plus shape), one migration, `i18n/urWords.ts` and `site/content/i18n.ts`, tests.

**Risks.** Cached lists, duplicate entries (a pinned notice must not also appear in the normal list), page 1 can hold up to three more items than other pages, migration chain, Urdu admin coverage.

**Tests.** Unit: active-pin rule (no date, future, past, unticked, more than three). Integration: pinned first, no duplicate, drops back after its date, an archived pinned notice never shows, drafts never pin. Visual: Home baselines unchanged with nothing pinned.

**Gate.** CI green; screenshots (home box and Notices list, with and without pins) reviewed by the owner before merge.
