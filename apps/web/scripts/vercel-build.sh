#!/bin/sh
# Vercel build entry (see docs/adr/0005-migrate-on-vercel-build.md).
# Applies pending Payload migrations, then builds. Fails the deploy if a migration fails.
set -eu

# Neon's pooled host ("-pooler") is for runtime; migrations use the direct host.
DATABASE_URL="$(printf '%s' "$DATABASE_URL" | sed 's/-pooler//')" pnpm db:migrate

# Sample content for the preview database only (docs/adr/0026-preview-sample-seeding.md). It runs only when this is a
# Vercel PREVIEW build and the flag is on; `seed:preview` checks the same locks again, plus the allowed database host
# (SEED_ALLOWED_DB_HOST, the direct host). A failure never fails the build. It runs before the build so the pages
# prerendered below can read the seeded rows.
if [ "${VERCEL_ENV:-}" = "preview" ] && [ "${SEED_SAMPLE_ON_PREVIEW:-}" = "true" ]; then
  DATABASE_URL="$(printf '%s' "$DATABASE_URL" | sed 's/-pooler//')" pnpm seed:preview || echo "[seed:preview] failed; continuing the build without Sample data"
else
  echo "[seed:preview] skipped (needs VERCEL_ENV=preview and SEED_SAMPLE_ON_PREVIEW=true)"
fi

# A confirmed one-off run that creates a DRAFT record for every built page (docs/adr/0035-built-pages-hosted-draft-seed.md).
# Runs only when SEED_BUILT_PAGES is "true" or "dry"; `seed:built-pages` refuses a hosted database unless
# SEED_BUILT_PAGES_CONFIRM_HOST equals the database host. Creates missing drafts only; a failure never fails the build.
if [ "${SEED_BUILT_PAGES:-}" = "true" ] || [ "${SEED_BUILT_PAGES:-}" = "dry" ]; then
  DATABASE_URL="$(printf '%s' "$DATABASE_URL" | sed 's/-pooler//')" pnpm seed:built-pages || echo "[seed:built-pages] failed; continuing the build"
else
  echo "[seed:built-pages] skipped (SEED_BUILT_PAGES is not set)"
fi

pnpm build
