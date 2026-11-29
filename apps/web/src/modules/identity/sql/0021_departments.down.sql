set local search_path to identity;
alter table if exists "account_review" drop column if exists "fallback";
drop table if exists "role_change";
drop table if exists "department";
