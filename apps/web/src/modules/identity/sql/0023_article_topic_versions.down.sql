set local search_path to identity;
drop trigger if exists "article_version_immutable" on identity."article_version";
drop function if exists identity.article_version_immutable();
drop table if exists identity."article_version";
do $$ begin
  if to_regclass('identity.article_review') is not null then
    alter table identity."article_review" drop column if exists "comments";
    create or replace function identity.article_review_append_only() returns trigger language plpgsql as $f$
    begin
      if (NEW."articleId", NEW."rev", NEW."decision", NEW."note", NEW."fallback", NEW."at") is distinct from (OLD."articleId", OLD."rev", OLD."decision", OLD."note", OLD."fallback", OLD."at")
         or (NEW."reviewerId" is not null and NEW."reviewerId" is distinct from OLD."reviewerId") then
        raise exception 'article_review is append-only';
      end if;
      return NEW;
    end $f$;
  end if;
end $$;
alter table if exists identity."article_published" drop column if exists "readingMinutes";
alter table if exists identity."article_published" drop column if exists "blocks";
alter table if exists identity."article_published" drop column if exists "topic";
alter table if exists identity."article" drop column if exists "topic";
