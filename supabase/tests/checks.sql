-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- TEST FILE — NEVER RUN IT ON SUPABASE, ON LOVABLE CLOUD OR IN LOVABLE'S SQL EDITOR. Only supabase/tests/test_rules.sh
-- runs it, on a throwaway PostgreSQL 16 that it starts for the purpose. It makes t.count_sql, which runs ANY SQL with
-- full rights and may be called by anyone (anon included) — on a real database that would hand the whole database to
-- every visitor. It refuses to run on a server that was not started with  -c vani.rules_test=throwaway, and t.count_sql
-- is made only inside that check, so it cannot be made without it even where errors do not stop the script.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
do $$ begin
  if coalesce(current_setting('vani.rules_test', true), '') <> 'throwaway' then
    raise exception 'supabase/tests/checks.sql is a test file for supabase/tests/test_rules.sh only: never run it on Supabase or Lovable Cloud.';
  end if;
end $$;
-- The rules of 0001–0005, checked person by person after seed.sql and 0005.
-- Every check prints one notice line that starts with PASS or FAIL.
create or replace function t.ok(_cond boolean, _what text) returns void language plpgsql as $$
begin
  if coalesce(_cond, false) then raise notice 'PASS %', _what; else raise notice 'FAIL %', _what; end if;
end $$;
-- runs _sql as the current role; PASS when it fails with SQLSTATE _state
create or replace function t.refused(_sql text, _state text, _what text) returns void language plpgsql as $$
begin
  execute _sql;
  raise notice 'FAIL % (no error)', _what;
exception when others then
  if sqlstate = _state then raise notice 'PASS %', _what;
  else raise notice 'FAIL % (got % %)', _what, sqlstate, sqlerrm; end if;
end $$;
-- runs _sql as the current role; PASS when it succeeds
create or replace function t.runs(_sql text, _what text) returns void language plpgsql as $$
begin
  execute _sql;
  raise notice 'PASS %', _what;
exception when others then
  raise notice 'FAIL % (got % %)', _what, sqlstate, sqlerrm;
end $$;
-- counts rows the person under test cannot see (runs _sql with full rights): made only on the test server
do $guard$ begin
  if coalesce(current_setting('vani.rules_test', true), '') <> 'throwaway' then
    raise exception 't.count_sql is made only on the throwaway test server of supabase/tests/test_rules.sh';
  end if;
  execute $f$create or replace function t.count_sql(_sql text) returns bigint language plpgsql security definer set search_path = '' as $b$
    declare n bigint; begin execute _sql into n; return n; end $b$ $f$;
end $guard$;
grant execute on all functions in schema t to anon, authenticated;

-- ── the database owner's view: what 0005 left in place
select t.ok((select count(*) from pg_policies where schemaname = 'public' and permissive = 'RESTRICTIVE') = 8,
            'eight restrictive "approved readers" policies');
select t.ok((select count(*) from public.saved_items where char_length(note) > 20000) = 1,
            'a row stored before the limits is kept (NOT VALID)');
select t.ok((select pg_get_constraintdef(oid) from pg_constraint where conname = 'reading_time_section_check') like '%songs%knowledge%',
            'reading time takes the sections songs and knowledge');

-- ── a person who is waiting (pending-c)
select t.act_as('pending-c');
set role authenticated;
select t.refused($$insert into public.saved_items (kind, item_id) values ('verse', 'BG_1_1')$$, '42501', 'waiting: cannot add a bookmark');
select t.refused($$select public.upsert_reading_time_batch('[{"day":"2026-12-01","section":"talks","seconds":5}]')$$, '42501', 'waiting: cannot add reading time');
select t.refused($$select public.merge_reading_progress('v:BG', '["2_13"]')$$, '42501', 'waiting: cannot add reading progress');
select t.refused($$insert into public.highlights (path, quote) values ('/verse/BG_1_1', 'x')$$, '42501', 'waiting: cannot add a highlight');
select t.ok(public.has_role(t.id('admin-a'), 'admin') = false, 'waiting: has_role about an administrator answers false (A8a-12)');
select t.ok(public.has_role(t.id('pending-c'), 'admin') = false, 'waiting: has_role about oneself answers false');
select t.ok(public.is_approved() = false, 'waiting: is_approved() is false');
select t.ok((select count(*) from public.user_access) = 1, 'waiting: sees one access row, the own');
reset role;

-- ── a blocked person (blocked-d) with rows from before 0005
select t.act_as('blocked-d');
set role authenticated;
select t.refused($$insert into public.saved_items (kind, item_id) values ('verse', 'BG_1_2')$$, '42501', 'blocked: cannot add a bookmark');
select t.runs($$update public.saved_items set note = 'x' where item_id = 'BG_2_13'$$, 'blocked: an update runs');
select t.ok((select count(*) from public.saved_items where note = 'x') = 0, 'blocked: ... and changes nothing');
select t.ok((select count(*) from (select 1 from public.saved_items) s) = 1, 'blocked: can still read the own bookmark');
select t.runs($$select public.delete_my_data()$$, 'blocked: "Delete my data" works');
select t.ok(t.count_sql(format('select count(*) from public.saved_items where user_id = %L', t.id('blocked-d'))) = 0
        and t.count_sql(format('select count(*) from public.reading_time where user_id = %L', t.id('blocked-d'))) = 0
        and t.count_sql(format('select count(*) from public.highlights where user_id = %L', t.id('blocked-d'))) = 0,
            'blocked: bookmarks, reading time and highlights are gone');
select t.ok(t.count_sql(format('select count(*) from public.profiles where id = %L and display_name is null', t.id('blocked-d'))) = 1,
            '"Delete my data" clears the profile name');
reset role;

-- ── an approved reader (reader-e)
select t.act_as('reader-e');
set role authenticated;
select t.ok(public.is_approved(), 'approved: is_approved() is true');
select t.runs($$insert into public.saved_items (kind, item_id, title, href, note) values ('verse', 'BG_1_3', 'Bg. 1.3', '/verse/BG_1_3', 'a note')$$, 'approved: adds a bookmark');
select t.runs($$insert into public.saved_items (kind, item_id, title, href, note) values ('verse', 'BG_1_3', 'Bg. 1.3', '/verse/BG_1_3', 'changed')
                on conflict (user_id, kind, item_id) do update set note = excluded.note$$, 'approved: changes a bookmark (upsert)');
select t.runs(format($$insert into public.saved_items (kind, item_id, note) values ('verse', 'BG_1_4', %L)$$, repeat('n', 20000)), 'approved: a note of 20,000 characters is taken');
select t.refused(format($$insert into public.saved_items (kind, item_id, note) values ('verse', 'BG_1_5', %L)$$, repeat('n', 20001)), '23514', 'approved: a note of 20,001 characters is refused');
select t.refused(format($$insert into public.saved_items (kind, item_id, title) values ('verse', 'BG_1_6', %L)$$, repeat('t', 1001)), '23514', 'approved: a title of 1,001 characters is refused');
select t.refused(format($$insert into public.saved_items (kind, item_id, href) values ('verse', 'BG_1_7', %L)$$, '/' || repeat('h', 2000)), '23514', 'approved: an address of 2,001 characters is refused');
select t.refused($$insert into public.saved_items (kind, item_id) values ('', 'BG_1_8')$$, '23514', 'approved: an empty kind is refused');
select t.refused(format($$insert into public.saved_items (kind, item_id) values ('verse', %L)$$, repeat('i', 301)), '23514', 'approved: an id of 301 characters is refused');
select t.runs($$select public.upsert_reading_time_batch(jsonb_build_array(
                  jsonb_build_object('day', current_date, 'section', 'songs', 'seconds', 30),
                  jsonb_build_object('day', current_date, 'section', 'knowledge', 'seconds', 40),
                  jsonb_build_object('day', current_date, 'section', 'talks', 'seconds', 50),
                  jsonb_build_object('day', '2019-12-31', 'section', 'talks', 'seconds', 60),
                  jsonb_build_object('day', current_date + 5, 'section', 'talks', 'seconds', 70)))$$,
              'approved: a batch with songs, knowledge and two impossible days is taken');
select t.ok((select count(*) from public.reading_time where section in ('songs', 'knowledge')) = 2, 'approved: songs and knowledge time is stored');
select t.ok((select count(*) from public.reading_time where day < date '2020-01-01' or day > current_date + 1) = 0, 'approved: the impossible days were skipped');
select t.runs($$select public.upsert_reading_time(date '1999-01-01', 'talks', 10)$$, 'approved: one impossible day is skipped without an error');
select t.refused($$insert into public.reading_time (day, section, seconds) values (date '2019-12-31', 'talks', 1)$$, '23514', 'approved: a direct row for 2019 is refused');
select t.refused($$insert into public.reading_time (day, section, seconds) values (current_date, 'bogus', 1)$$, '23514', 'approved: an unknown section is refused');
select t.runs($$select public.merge_reading_progress('v:BG', '["2_13","2_14"]')$$, 'approved: adds reading progress');
select t.refused($$select public.merge_reading_progress('v:SB', (select jsonb_agg(g::text) from generate_series(1, 50001) g))$$, '23514', 'approved: a progress list of 50,001 entries is refused');
select t.refused(format($$select public.merge_reading_progress(%L, '["1"]')$$, repeat('b', 101)), '23514', 'approved: a book name of 101 characters is refused');
select t.runs($$insert into public.highlights (path, quote, prefix, suffix, title) values ('/verse/BG_1_1', 'q', repeat('p', 80), repeat('s', 80), 'Bg. 1.1')$$, 'approved: adds a highlight');
select t.refused(format($$insert into public.highlights (path, quote, prefix) values ('/verse/BG_1_1', 'q', %L)$$, repeat('p', 401)), '23514', 'approved: a highlight context of 401 characters is refused');
select t.refused(format($$insert into public.highlights (path, quote, title) values ('/verse/BG_1_1', 'q', %L)$$, repeat('t', 1001)), '23514', 'approved: a highlight title of 1,001 characters is refused');
select t.ok(public.has_role(t.id('admin-a'), 'admin') = false, 'approved reader: has_role about an administrator answers false (A8a-12)');
select t.runs(format($$update public.profiles set display_name = %L where id = auth.uid()$$, repeat('x', 500)), 'approved: a long profile name is taken');
select t.ok((select char_length(display_name) from public.profiles where id = auth.uid()) = 120, 'approved: the profile name is cut to 120 characters');
-- 1,000 progress lists, then the next one is refused; an existing one can still be changed
select t.runs($$insert into public.reading_progress (book, items) select 'b' || g, '[]' from generate_series(1, 999) g$$, 'approved: 1,000 progress lists are taken');
select t.refused($$insert into public.reading_progress (book, items) values ('one-too-many', '[]')$$, '54000', 'approved: progress list 1,001 is refused');
select t.runs($$select public.merge_reading_progress('v:BG', '["2_15"]')$$, 'approved: at the limit an existing progress list still grows');
-- 10,000 bookmarks (three exist), then the next one is refused; an existing one can still be changed
select t.ok((select count(*) from public.saved_items) = 3, 'approved: three bookmarks so far');
select t.runs($$insert into public.saved_items (kind, item_id) select 'verse', 'X_' || g from generate_series(1, 9997) g$$, 'approved: 10,000 bookmarks are taken');
select t.refused($$insert into public.saved_items (kind, item_id) values ('verse', 'one-too-many')$$, '54000', 'approved: bookmark 10,001 is refused');
select t.runs($$insert into public.saved_items (kind, item_id, note) values ('verse', 'BG_1_3', 'again')
                on conflict (user_id, kind, item_id) do update set note = excluded.note$$, 'approved: at the limit an existing bookmark can still be changed');
reset role;

-- ── anonymous visitors and helper functions
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select t.refused($$select public.is_approved()$$, '42501', 'anonymous: is_approved() is not callable');
select t.refused($$select public.delete_my_account()$$, '42501', 'anonymous: delete_my_account() is not callable');
select t.refused($$select public.has_role(gen_random_uuid(), 'admin')$$, '42501', 'anonymous: has_role() is not callable');
select t.refused($$select count(*) from public.saved_items$$, '42501', 'anonymous: no bookmarks');
reset role;
select t.act_as('reader-e');
set role authenticated;
select t.refused(format($$select public.access_forget(%L, 'x')$$, t.id('pending-c')), '42501', 'reader: access_forget() is not callable');
select t.refused(format($$select public.access_keep_an_admin(%L)$$, t.id('admin-a')), '42501', 'reader: access_keep_an_admin() is not callable');
select t.refused(format($$select public.admin_remove_person(%L)$$, t.id('pending-c')), '42501', 'reader: cannot remove a person');
select t.refused($$select public.admin_remove_old_requests(60)$$, '42501', 'reader: cannot remove old requests');
reset role;

-- ── administrators (admin-a)
select t.act_as('admin-a');
set role authenticated;
select t.ok(public.has_role(t.id('admin-b'), 'admin'), 'administrator: has_role about another administrator answers true');
select t.ok((select is_admin from public.admin_list_users() where user_id = t.id('admin-b')), 'administrator: the list shows the other administrator');
select t.runs(format($$select public.admin_set_access(%L, 'approved')$$, t.id('blocked-d')), 'administrator: restores access of the blocked person');
select t.ok((select note from public.user_access where user_id = t.id('blocked-d')) = 'spam test', 'restoring access keeps the reason of the block (A8a-13)');
select t.runs(format($$select public.admin_set_access(%L, 'approved', 'new note')$$, t.id('blocked-d')), 'administrator: a new note replaces it');
select t.ok((select note from public.user_access where user_id = t.id('blocked-d')) = 'new note', 'the new note is stored');
select t.refused(format($$select public.admin_remove_person(%L)$$, t.id('admin-a')), 'P0001', 'administrator: cannot remove themselves this way');
select t.runs(format($$select public.admin_remove_person(%L)$$, t.id('friend-f')), 'administrator: removes a person');
reset role;
select t.ok(not exists (select 1 from auth.users where email like 'friend-f@%'), 'the removed person''s login is gone');
select t.ok(not exists (select 1 from public.access_allowlist where email like 'friend-f@%'), 'the removed person''s address left the allow-list');
select t.ok(not exists (select 1 from public.access_audit where target_email like 'friend-f@%' or actor_email like 'friend-f@%'), 'the removed person''s address is blanked in the history');
select t.ok(exists (select 1 from public.access_audit where action = 'remove_account' and detail = 'by an administrator'), 'the history records the removal');
select t.act_as('admin-a');
set role authenticated;
select t.refused($$select public.admin_remove_old_requests(10)$$, 'P0001', 'administrator: requests are kept at least 30 days');
select t.ok(public.admin_remove_old_requests(60) = 1, 'administrator: removes the one request older than 60 days');
reset role;
select t.ok(not exists (select 1 from auth.users where email like 'old-g@%') and exists (select 1 from auth.users where email like 'pending-c@%'),
            'the old request is gone, the recent one stays');

-- ── the person removes their own account (pending-c withdraws the request)
select t.act_as('pending-c');
set role authenticated;
select t.runs($$select public.delete_my_account()$$, 'waiting: withdraws the request (delete_my_account)');
reset role;
select t.ok(not exists (select 1 from auth.users where email like 'pending-c@%')
        and not exists (select 1 from public.user_access where email like 'pending-c@%')
        and not exists (select 1 from public.access_audit where target_email like 'pending-c@%' or actor_email like 'pending-c@%'),
            'the login, the request and the address in the history are gone');
select t.ok(exists (select 1 from public.access_audit where action = 'remove_account' and detail = 'by the person'), 'the history records it');
