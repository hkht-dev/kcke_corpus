-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- TEST FILE — NEVER RUN IT ON SUPABASE, ON LOVABLE CLOUD OR IN LOVABLE'S SQL EDITOR. Only supabase/tests/test_rules.sh
-- runs it, on a throwaway PostgreSQL 16 that it starts for the purpose. It adds made-up accounts to auth.users and
-- makes functions that act for any user (t.act_as) and that anyone may call. It refuses to run on a server that was
-- not started with  -c vani.rules_test=throwaway: the schema t is made only after that check, so nothing below can be
-- made without it (in psql the file also stops at the first error).
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
\set ON_ERROR_STOP on
do $$ begin
  if coalesce(current_setting('vani.rules_test', true), '') <> 'throwaway' then
    raise exception 'supabase/tests/seed.sql is a test file for supabase/tests/test_rules.sh only: never run it on Supabase or Lovable Cloud. Nothing was changed.';
  end if;
  create schema if not exists t;
end $$;
-- People and rows as they can exist on a database with 0001–0004 applied. Made-up addresses on the reserved .invalid
-- domain. Run as the database owner, BEFORE 0005.
create or replace function t.id(_name text) returns uuid language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u where u.email = _name || '@test.invalid'
$$;
create or replace function t.act_as(_name text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(t.id(_name)::text, ''), false)
$$;
grant usage on schema t to anon, authenticated;
grant execute on all functions in schema t to anon, authenticated;

-- The first confirmed account becomes administrator (0003's first-administrator rule); the others wait.
insert into auth.users (email, email_confirmed_at) values ('admin-a@test.invalid', now());
insert into auth.users (email, email_confirmed_at) values ('admin-b@test.invalid', now());
insert into auth.users (email, email_confirmed_at) values ('pending-c@test.invalid', now());
insert into auth.users (email, email_confirmed_at) values ('blocked-d@test.invalid', now());
insert into auth.users (email, email_confirmed_at) values ('reader-e@test.invalid', now());
insert into auth.users (email, email_confirmed_at) values ('old-g@test.invalid', now());
update public.user_access set requested_at = now() - interval '100 days' where user_id = t.id('old-g');

select t.act_as('admin-a');
set role authenticated;
select public.admin_set_access(t.id('admin-b'), 'approved');
select public.admin_set_admin(t.id('admin-b'), true);
select public.admin_set_access(t.id('reader-e'), 'approved');
select public.admin_set_access(t.id('blocked-d'), 'blocked', 'spam test');
select public.admin_allow_email('friend-f@test.invalid', 'invited');
reset role;
insert into auth.users (email, email_confirmed_at) values ('friend-f@test.invalid', now());   -- let in by the allow-list

-- Before 0005 a blocked person could still write (audit A7b-14): rows that "Delete my data" must remove later.
select t.act_as('blocked-d');
set role authenticated;
insert into public.saved_items (kind, item_id, title, href) values ('verse', 'BG_2_13', 'Bg. 2.13', '/verse/BG_2_13');
select public.upsert_reading_time(current_date, 'talks', 60);
insert into public.highlights (path, quote) values ('/verse/BG_2_13', 'a passage');
reset role;

-- A row stored before the limits existed (a note longer than 20,000 characters): 0005 must apply without refusing it.
select t.act_as('reader-e');
set role authenticated;
insert into public.saved_items (kind, item_id, title, href, note) values ('verse', 'BG_2_14', 'Bg. 2.14', '/verse/BG_2_14', repeat('n', 25000));
reset role;
select set_config('request.jwt.claim.sub', '', false);
