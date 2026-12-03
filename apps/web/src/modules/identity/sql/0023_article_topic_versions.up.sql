-- FP-28 Rich article editor and review tools (ADR-0033). A topic, the approved block tree, a kept version for every submission, comments on paragraphs.
set local search_path to identity;

alter table "article" add column if not exists "topic" text check ("topic" is null or "topic" in ('research','teaching','community','environment','technology','health','culture','policy','students','other'));
alter table "article_published" add column if not exists "topic" text check ("topic" is null or "topic" in ('research','teaching','community','environment','technology','health','culture','policy','students','other'));
-- The tree the reviewer approved, frozen at approval so a later parser change cannot alter what is public. Null for rows approved before this migration.
alter table "article_published" add column if not exists "blocks" jsonb check ("blocks" is null or jsonb_typeof("blocks") = 'array');
alter table "article_published" add column if not exists "readingMinutes" integer check ("readingMinutes" is null or "readingMinutes" between 1 and 600);

-- One row per submission, as it was sent. Never changed. Gone only with the article.
create table if not exists "article_version" (
  "id" bigserial primary key,
  "articleId" uuid not null references "article" ("id") on delete cascade,
  "rev" integer not null,
  "title" text not null,
  "summary" text not null,
  "body" text not null,
  "language" text not null check ("language" in ('en','ur')),
  "topic" text,
  "keywords" text[] not null default '{}',
  "at" timestamptz not null default now(),
  unique ("articleId", "rev")
);
create or replace function identity.article_version_immutable() returns trigger language plpgsql as $$
begin
  raise exception 'article_version is append-only';
end $$;
drop trigger if exists "article_version_immutable" on "article_version";
create trigger "article_version_immutable" before update on "article_version" for each row execute function identity.article_version_immutable();

-- Comments a reviewer attached to paragraphs when asking for changes: [{ "block": 3, "text": "..." }], at most 10.
alter table "article_review" add column if not exists "comments" jsonb not null default '[]' check (jsonb_typeof("comments") = 'array' and jsonb_array_length("comments") <= 10);
create or replace function identity.article_review_append_only() returns trigger language plpgsql as $$
begin
  if (NEW."articleId", NEW."rev", NEW."decision", NEW."note", NEW."fallback", NEW."at", NEW."comments") is distinct from (OLD."articleId", OLD."rev", OLD."decision", OLD."note", OLD."fallback", OLD."at", OLD."comments")
     or (NEW."reviewerId" is not null and NEW."reviewerId" is distinct from OLD."reviewerId") then
    raise exception 'article_review is append-only';
  end if;
  return NEW;
end $$;
