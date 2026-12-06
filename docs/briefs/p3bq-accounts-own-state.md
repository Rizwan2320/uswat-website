# Slice 3bq: Accounts opens only when pressed

- **Objective:** the Accounts section of the left menu is shut until the person presses it, and nothing else opens it. Owner report, Sun 2026-12-06 19:41: "I just open Special days and the Accounts section unhides simultaneously", after slice 3bn.
- **Finding:** on current main, with the same clicks (close Accounts, toggle another section, click Special days, Notices, Users), Accounts stayed shut in a real browser, so the cause was not reproduced. Remaining ways it could open: it shared two things with Payload's sections, the state saved in the account's preferences and the helper in `NavHome` that opens the section holding the current page; a tab open from before #278 also runs the old helper.
- **Change:** `AccountsNav/AccountsGroup.tsx` draws the section with Payload's markup and styles but keeps its own state: shut at first, then the person's last press, kept in this browser (`uos-accounts-open-v1`). `NavHome` skips it completely. `AccountsNav` no longer reads the preferences.
- **Not changed:** the links, who sees Accounts, access rules, any data.
- **Risks:** the open/closed choice is per browser now, not per account. A press made before the page has finished starting does nothing (as for any section).
- **Tests:** `tests/e2e/admin-accounts-menu.e2e.spec.ts` (shut at first, remembers after reload; stays shut when another section is toggled and Special days and Users are opened); the other Accounts specs start with it open.
- **Gate:** CI green; lead merges. Owner to confirm on the live site after deploying, in a fresh tab.
