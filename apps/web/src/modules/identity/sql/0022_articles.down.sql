set local search_path to identity;
do $$ begin
  if to_regclass('identity.notification') is not null then
    delete from identity."notification" where "kind" in ('article-approved','article-returned','article-waiting');
    alter table identity."notification" drop constraint if exists "notification_kind_check";
    alter table identity."notification" add constraint "notification_kind_check" check ("kind" in ('profile-approved','profile-returned','account-confirmed','works-found','delegation-received','delegation-ended','delegate-activity','review-waiting'));
  end if;
end $$;
drop table if exists "article_sync";
drop trigger if exists "article_review_append_only" on "article_review";
drop function if exists identity.article_review_append_only();
drop table if exists "article_review";
drop table if exists "article_published";
drop table if exists "article";
