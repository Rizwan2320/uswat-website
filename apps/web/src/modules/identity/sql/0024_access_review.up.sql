set local search_path to identity;

-- FP-30 (ADR-0034): the chair's quarterly access review. One row per department per quarter, and one row per person the head answered for,
-- with a snapshot of what the head saw. Both are append-only. No foreign key to "user": a later change or removal of an account must not
-- change or remove what was reviewed.
create table if not exists "access_review" (
  "id" uuid primary key default gen_random_uuid(),
  "department" text not null check (char_length("department") between 1 and 80),
  "quarter" text not null check ("quarter" ~ '^[0-9]{4}-Q[1-4]$'),
  "headId" text not null,
  "headName" text not null check (char_length("headName") between 1 and 200),
  "people" integer not null check ("people" >= 0),
  "flagged" integer not null check ("flagged" >= 0 and "flagged" <= "people"),
  "completedAt" timestamptz not null default CURRENT_TIMESTAMP,
  unique ("department", "quarter")
);

create table if not exists "access_review_item" (
  "id" uuid primary key default gen_random_uuid(),
  "reviewId" uuid not null references "access_review" ("id"),
  "subjectId" text not null,
  "subjectName" text not null check (char_length("subjectName") between 1 and 200),
  "state" text not null check ("state" in ('active','waiting','suspended')),
  "head" boolean not null,
  "reviewer" boolean not null,
  "delegationsGiven" integer not null check ("delegationsGiven" >= 0),
  "delegationsReceived" integer not null check ("delegationsReceived" >= 0),
  "passkeys" integer not null check ("passkeys" >= 0),
  "lastSignIn" timestamptz,
  "decision" text not null check ("decision" in ('keep','flag')),
  "note" text check ("note" is null or char_length("note") between 1 and 200),
  check (("decision" = 'flag') = ("note" is not null)),
  unique ("reviewId", "subjectId")
);
create index if not exists "access_review_item_review_idx" on "access_review_item" ("reviewId");

create or replace function identity.access_review_append_only() returns trigger language plpgsql as $$
begin
  raise exception '% is append-only', tg_table_name;
end $$;
drop trigger if exists "access_review_append_only" on "access_review";
create trigger "access_review_append_only" before update or delete on "access_review" for each row execute function identity.access_review_append_only();
drop trigger if exists "access_review_item_append_only" on "access_review_item";
create trigger "access_review_item_append_only" before update or delete on "access_review_item" for each row execute function identity.access_review_append_only();
