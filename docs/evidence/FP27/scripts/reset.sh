#!/usr/bin/env bash
# Local only: rebuild scratch portal database fp20 with demo people and public-page links (FP-27). Run from apps/web with the portal env loaded. All Sample, example.invalid.
set -euo pipefail
export PGPASSWORD=postgres
R="npx tsx scripts/identity-roles.ts"
psql -h 127.0.0.1 -p 5544 -U postgres -qc "drop database if exists fp20" -c "create database fp20"
npx tsx scripts/identity-migrate.ts up | tail -1 | cut -c1-40
mk() { npx tsx ../../docs/evidence/FP7/scripts/seed-user.ts "$1" 'Sample-Pass-Phrase-77' >/dev/null; psql -h 127.0.0.1 -p 5544 -U postgres -d fp20 -qc "update identity.\"user\" set name='$2' where email='$1'"; }
mk fp22.reg@example.invalid 'Registrar Sample'
mk demo.head.physics@example.invalid 'Dr Head Physics'
mk demo.head.chemistry@example.invalid 'Dr Head Chemistry'
mk demo.faculty.physics@example.invalid 'Dr Faculty Physics'
mk demo.faculty.botany@example.invalid 'Dr Faculty Botany'
$R set-department fp22.reg@example.invalid "Registrar’s Office" >/dev/null; $R grant-verifier fp22.reg@example.invalid >/dev/null
$R set-department demo.head.physics@example.invalid "Physics" >/dev/null; $R grant-reviewer demo.head.physics@example.invalid >/dev/null; $R grant-head demo.head.physics@example.invalid >/dev/null
$R set-department demo.head.chemistry@example.invalid "Chemistry" >/dev/null; $R grant-reviewer demo.head.chemistry@example.invalid >/dev/null; $R grant-head demo.head.chemistry@example.invalid >/dev/null
$R set-department demo.faculty.physics@example.invalid "Physics" >/dev/null
$R set-department demo.faculty.botany@example.invalid "Botany" >/dev/null
psql -h 127.0.0.1 -p 5544 -U postgres -d fp20 -Atc "select count(*) from identity.\"user\""
# FP-27: authors need a link to their public page (recordRef) to have an article shown under their name. Sample slugs.
psql -h 127.0.0.1 -p 5544 -U postgres -d fp20 -qc "insert into identity.account_status (\"userId\",\"status\",\"recordRef\") select id, 'active', case email when 'demo.faculty.physics@example.invalid' then 'dr-faculty-physics' when 'demo.faculty.botany@example.invalid' then 'dr-faculty-botany' end from identity.\"user\" where email in ('demo.faculty.physics@example.invalid','demo.faculty.botany@example.invalid')"
