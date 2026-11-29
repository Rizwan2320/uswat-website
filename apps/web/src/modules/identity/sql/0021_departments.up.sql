set local search_path to identity;

-- FP-24: the fixed list of departments (the owner's list of 2026-11-29; departments only, not programmes, because departments have heads).
-- Accounts keep their department as the listed name, so people, heads and reviewers still match by name. "sample" marks the one department the
-- owner said was invented; the screens show it with a Sample tag.
create table if not exists "department" (
  "key" text primary key check ("key" ~ '^[a-z0-9-]{1,64}$'),
  "name" text not null unique check (char_length("name") between 1 and 80),
  "position" integer not null,
  "sample" boolean not null default false
);
insert into "department" ("position", "key", "name", "sample") values
  (1, 'dcst', 'DCST', false),
  (2, 'allied-health-sciences', 'Allied Health Sciences', false),
  (3, 'physics', 'Physics', false),
  (4, 'chemistry', 'Chemistry', false),
  (5, 'mathematics-statistics', 'Mathematics and Statistics', false),
  (6, 'botany', 'Botany', false),
  (7, 'zoology', 'Zoology', false),
  (8, 'biotechnology-genetics-forensic-microbiology', 'Biotechnology, Genetics, Forensic and Microbiology', false),
  (9, 'psychological-studies', 'Psychological Studies', false),
  (10, 'agricultural-sciences-forestry', 'Agricultural Sciences and Forestry', false),
  (11, 'geology', 'Geology', false),
  (12, 'archaeology', 'Archaeology', false),
  (13, 'environmental-sciences', 'Environmental Sciences', false),
  (14, 'economics-development-studies', 'Economics and Development Studies', false),
  (15, 'english-foreign-languages', 'English and Foreign Languages', false),
  (16, 'management-commerce', 'Management and Commerce', false),
  (17, 'education-staff-training', 'Education and Staff Training', false),
  (18, 'home-economics', 'Home Economics', false),
  (19, 'islamic-arabic-studies', 'Islamic and Arabic Studies', false),
  (20, 'law-sharia', 'Law and Sharia', false),
  (21, 'media-communication-studies', 'Media and Communication Studies', false),
  (22, 'pakistan-studies', 'Pakistan Studies', false),
  (23, 'pashto', 'Pashto', false),
  (24, 'social-gender-studies', 'Social and Gender Studies', false),
  (25, 'tourism-hospitality', 'Tourism and Hospitality', false),
  (26, 'urdu', 'Urdu', false),
  (27, 'climate-change-disaster-management', 'Climate Change and Disaster Management', true)
on conflict ("key") do nothing;

-- Every change to who is a head or a reviewer, by whom. Insert-only.
create table if not exists "role_change" (
  "id" bigserial primary key,
  "subjectId" text not null references "user" ("id") on delete cascade,
  "actorId" text references "user" ("id") on delete set null,
  "role" text not null check ("role" in ('head', 'reviewer')),
  "action" text not null check ("action" in ('granted', 'removed')),
  "department" text not null,
  "at" timestamptz not null default now()
);
create index if not exists "role_change_subject_idx" on "role_change" ("subjectId", "at" desc);

-- Whether an account was confirmed by the Registrar's office because its department had no active head.
alter table "account_review" add column if not exists "fallback" boolean not null default false;
