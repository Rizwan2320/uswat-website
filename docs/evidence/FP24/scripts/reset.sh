#!/usr/bin/env bash
# Local only: rebuild the scratch portal database fp20 with a Registrar (no department head anywhere) and one active person in
# Physics who will be made head by the Registrar during the run. Run from apps/web with the portal env loaded.
set -euo pipefail
export PGPASSWORD=postgres
psql -h 127.0.0.1 -p 5544 -U postgres -qc "drop database if exists fp20" -c "create database fp20"
npx tsx scripts/identity-migrate.ts up | tail -1 | cut -c1-40
for e in fp22.reg@example.invalid fp24.lead@example.invalid; do npx tsx ../../docs/evidence/FP7/scripts/seed-user.ts $e 'Sample-Pass-Phrase-77' | tail -1 >/dev/null; done
psql -h 127.0.0.1 -p 5544 -U postgres -d fp20 -qc "update identity.\"user\" set name='Registrar Sample' where email='fp22.reg@example.invalid'" -c "update identity.\"user\" set name='Dr Lead Sample' where email='fp24.lead@example.invalid'"
npx tsx scripts/identity-roles.ts set-department fp22.reg@example.invalid "Registrar’s Office" >/dev/null
npx tsx scripts/identity-roles.ts grant-verifier fp22.reg@example.invalid >/dev/null
npx tsx scripts/identity-roles.ts set-department fp24.lead@example.invalid "Physics" >/dev/null
psql -h 127.0.0.1 -p 5544 -U postgres -d fp20 -Atc "select count(*) from identity.department"
