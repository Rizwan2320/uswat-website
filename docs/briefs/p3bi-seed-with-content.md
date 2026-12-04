# Slice 3bi: seeded pages carry their content

- **Objective:** the draft department and programme records made by `seed:built-pages` show the same text the public pages show, so the owner can edit it in the CMS instead of seeing "0 of 12 parts filled".
- **Paths:** `apps/web/scripts/seed-built-pages.ts`, `apps/web/scripts/seed-page-content.ts`, `apps/web/tests/int/seedBuiltPages.int.spec.ts`, `docs/predictions.md`, `docs/STATUS.md`.
- **Risks:** writing to a hosted database (same ADR-0035 guard as the records); overwriting an editor's work (fills only empty sections, reads the latest draft); content invented (none: it all comes from the code profiles).
- **Tests:** integration (sections filled, second run "already filled", an edit survives); counts helper unit-style.
- **Gate:** scratch run shows 78 filled then 78 already filled; CI green; the owner approves the Neon run.
