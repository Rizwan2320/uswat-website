set local search_path to identity;
alter table if exists "invitation" drop column if exists "delivery";
alter table if exists "invitation" drop column if exists "invitedBy";
