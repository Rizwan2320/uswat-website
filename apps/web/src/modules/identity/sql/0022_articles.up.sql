-- FP-27 Faculty articles (ADR-0032). The portal keeps the working copy, the published copy, the review log and the queue for the public site.
set local search_path to identity;

create table if not exists "article" (
  "id" uuid primary key default gen_random_uuid(),
  "authorId" text not null references "user" ("id") on delete cascade,
  "status" text not null default 'draft' check ("status" in ('draft','submitted')),
  "rev" integer not null default 1 check ("rev" >= 1),
  "title" text not null default '' check (char_length("title") <= 200),
  "summary" text not null default '' check (char_length("summary") <= 400),
  "body" text not null default '' check (char_length("body") <= 20000),
  "language" text not null default 'en' check ("language" in ('en','ur')),
  "keywords" text[] not null default '{}' check (cardinality("keywords") <= 5),
  "reviewNote" text check ("reviewNote" is null or char_length("reviewNote") <= 500),
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists "article_author" on "article" ("authorId", "updatedAt" desc);
create index if not exists "article_submitted" on "article" ("updatedAt") where "status" = 'submitted';

-- What is public: a copy taken at approval. The slug never changes once given.
create table if not exists "article_published" (
  "articleId" uuid primary key references "article" ("id") on delete cascade,
  "slug" text not null unique check ("slug" ~ '^[a-z0-9-]{1,80}$'),
  "title" text not null,
  "summary" text not null,
  "body" text not null,
  "language" text not null check ("language" in ('en','ur')),
  "keywords" text[] not null default '{}',
  "department" text not null,
  "rev" integer not null,
  "approvedAt" timestamptz not null,
  "reviewerId" text references "user" ("id") on delete set null,
  "unpublishedAt" timestamptz
);

-- Every decision, kept. Only the reviewer link may be cleared (when that account is purged).
create table if not exists "article_review" (
  "id" bigserial primary key,
  "articleId" uuid not null references "article" ("id") on delete cascade,
  "rev" integer not null,
  "reviewerId" text references "user" ("id") on delete set null,
  "decision" text not null check ("decision" in ('approved','changes-requested')),
  "note" text check ("note" is null or char_length("note") <= 500),
  "fallback" boolean not null default false,
  "at" timestamptz not null default now()
);
create index if not exists "article_review_article" on "article_review" ("articleId", "at");

create or replace function identity.article_review_append_only() returns trigger language plpgsql as $$
begin
  if (NEW."articleId", NEW."rev", NEW."decision", NEW."note", NEW."fallback", NEW."at") is distinct from (OLD."articleId", OLD."rev", OLD."decision", OLD."note", OLD."fallback", OLD."at")
     or (NEW."reviewerId" is not null and NEW."reviewerId" is distinct from OLD."reviewerId") then
    raise exception 'article_review is append-only';
  end if;
  return NEW;
end $$;
drop trigger if exists "article_review_append_only" on "article_review";
create trigger "article_review_append_only" before update on "article_review" for each row execute function identity.article_review_append_only();

-- The queue for the public site: one row per article holding the latest thing the site must be told.
create table if not exists "article_sync" (
  "articleId" uuid primary key references "article" ("id") on delete cascade,
  "action" text not null check ("action" in ('publish','unpublish')),
  "queuedAt" timestamptz not null,
  "lastAttemptAt" timestamptz,
  "doneAt" timestamptz,
  "lastError" text check ("lastError" is null or char_length("lastError") <= 200)
);
create index if not exists "article_sync_waiting" on "article_sync" ("queuedAt") where "doneAt" is null;

-- Notices for authors and reviewers join the digest kinds.
alter table "notification" drop constraint if exists "notification_kind_check";
alter table "notification" add constraint "notification_kind_check" check ("kind" in ('profile-approved','profile-returned','account-confirmed','works-found','delegation-received','delegation-ended','delegate-activity','review-waiting','article-approved','article-returned','article-waiting'));
