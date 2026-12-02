set local search_path to identity;
drop table if exists "access_review_item";
drop table if exists "access_review";
drop function if exists identity.access_review_append_only();
