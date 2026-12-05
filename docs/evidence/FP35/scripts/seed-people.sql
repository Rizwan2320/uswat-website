-- FP-35 scratch seed, never run against a live database: two departments and three People pages for the invite-check browser run.
-- Run against the scratch CMS database only (fp29cms). Safe to run twice.
do $$
declare phys int; bot int; a int; b int; c int;
begin
  select _parent_id into phys from departments_locales where _locale = 'en' and name = 'Physics' limit 1;
  if phys is null then
    insert into departments default values returning id into phys;
    insert into departments_locales (_locale, _parent_id, name) values ('en', phys, 'Physics');
  end if;
  select _parent_id into bot from departments_locales where _locale = 'en' and name = 'Botany' limit 1;
  if bot is null then
    insert into departments default values returning id into bot;
    insert into departments_locales (_locale, _parent_id, name) values ('en', bot, 'Botany');
  end if;
  if not exists (select 1 from people where slug = 'sample-person-31') then
    insert into people (slug, department_id, _status) values ('sample-person-31', phys, 'published') returning id into a;
    insert into people_locales (_locale, _parent_id, name) values ('en', a, 'Dr Sara Sample');
  end if;
  if not exists (select 1 from people where slug = 'sample-person-40') then
    insert into people (slug, department_id, _status) values ('sample-person-40', bot, 'published') returning id into b;
    insert into people_locales (_locale, _parent_id, name) values ('en', b, 'Dr Bina Botany');
  end if;
  if not exists (select 1 from people where slug = 'sample-person-41') then
    insert into people (slug, _status) values ('sample-person-41', 'published') returning id into c;
    insert into people_locales (_locale, _parent_id, name) values ('en', c, 'Dr No Department');
  end if;
end $$;
