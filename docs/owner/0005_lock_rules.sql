-- Vāṇī Atlas — migration 0005: tighter database rules (security audit, December 2026).
--
-- PREPARED, NOT YET APPLIED to the live database. Only the owner applies it, through the Lovable project
-- (docs/OWNER_STEPS_LOCK_SERVER.md, section 2). Once it is applied, move this file to
-- supabase/migrations/0005_lock_rules.sql and record it in docs/LOVABLE_SUPABASE.md section 8.
--
-- Apply after 0001–0004. Safe to run more than once (tested twice in a row on a scratch PostgreSQL 16).
-- Order rule: running an OLDER file again after this one puts back that file's older functions. After any repair,
-- run every file again in order, 0001 to the newest. (The policies and limits below are separate objects, which a
-- re-run of 0001 or 0002 does not remove.)
--
-- What it changes
--  1. Only approved readers can add or change rows in reading_time, saved_items, reading_progress and highlights.
--     Everyone can still read and delete their own rows, so "Delete my data" works for a blocked person too.
--  2. Size limits: text lengths on bookmarks, highlights and reading progress; reading days from 2020-01-01 to
--     tomorrow (the reading-time functions skip other days instead of failing); at most 10,000 bookmarks,
--     20,000 highlights and 1,000 progress lists per account; the profile name is cut to 120 characters.
--  3. Reading time also accepts the sections 'songs' and 'knowledge' (the site already sends them; until now that
--     time waited on the reader's device).
--  4. has_role() tells a person about their own role only; administrators may ask about anyone.
--  5. Restoring access keeps the reason written when the person was blocked.
--  6. Changes of access and roles happen one at a time, and none of them, nor a removal, can leave the library
--     without an approved administrator.
--  7. delete_my_account(): a person removes their own account, request and every row (while waiting, blocked or
--     approved). admin_remove_person(user): an administrator does it for someone else.
--     admin_remove_old_requests(days): removes requests nobody answered in that many days (at least 30).
--     The e-mail address of a removed person is blanked in the history and taken off the allow-list.
--  8. delete_my_data() also clears the name the sign-up gave the profile.

-- ───────────────────────────────────────────────────────────── 1. only approved readers add or change rows
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_access a where a.user_id = auth.uid() and a.status = 'approved');
$$;
revoke execute on function public.is_approved() from public, anon;
grant  execute on function public.is_approved() to authenticated;

-- Restrictive policies are added to the "own rows" policies of 0001/0002 (both must pass).
drop policy if exists "reading_time: approved readers add"        on public.reading_time;
drop policy if exists "reading_time: approved readers change"     on public.reading_time;
drop policy if exists "saved_items: approved readers add"         on public.saved_items;
drop policy if exists "saved_items: approved readers change"      on public.saved_items;
drop policy if exists "reading_progress: approved readers add"    on public.reading_progress;
drop policy if exists "reading_progress: approved readers change" on public.reading_progress;
drop policy if exists "highlights: approved readers add"          on public.highlights;
drop policy if exists "highlights: approved readers change"       on public.highlights;
create policy "reading_time: approved readers add"        on public.reading_time     as restrictive for insert to authenticated with check ((select public.is_approved()));
create policy "reading_time: approved readers change"     on public.reading_time     as restrictive for update to authenticated using ((select public.is_approved())) with check ((select public.is_approved()));
create policy "saved_items: approved readers add"         on public.saved_items      as restrictive for insert to authenticated with check ((select public.is_approved()));
create policy "saved_items: approved readers change"      on public.saved_items      as restrictive for update to authenticated using ((select public.is_approved())) with check ((select public.is_approved()));
create policy "reading_progress: approved readers add"    on public.reading_progress as restrictive for insert to authenticated with check ((select public.is_approved()));
create policy "reading_progress: approved readers change" on public.reading_progress as restrictive for update to authenticated using ((select public.is_approved())) with check ((select public.is_approved()));
create policy "highlights: approved readers add"          on public.highlights       as restrictive for insert to authenticated with check ((select public.is_approved()));
create policy "highlights: approved readers change"       on public.highlights       as restrictive for update to authenticated using ((select public.is_approved())) with check ((select public.is_approved()));

-- ───────────────────────────────────────────────────────────── 2. size limits
-- NOT VALID: rows already stored are not checked (nothing is refused or lost at the moment of applying); every new or
-- changed row is. The limits are well above what the site writes (bookmark notes ≤ 4,000 characters on the page,
-- two merged notes ≤ about 8,000; highlight titles ≤ 300, quote context ≤ 80).
alter table public.saved_items drop constraint if exists saved_items_sizes;
alter table public.saved_items add constraint saved_items_sizes check (
      char_length(kind) between 1 and 60
  and char_length(item_id) between 1 and 300
  and coalesce(char_length(title), 0) <= 1000
  and coalesce(char_length(href), 0) <= 2000
  and coalesce(char_length(note), 0) <= 20000) not valid;

alter table public.highlights drop constraint if exists highlights_sizes;
alter table public.highlights add constraint highlights_sizes check (
      coalesce(char_length(anchor), 0) <= 8000
  and char_length(prefix) <= 400
  and char_length(suffix) <= 400
  and char_length(title) <= 1000) not valid;

alter table public.reading_progress drop constraint if exists reading_progress_sizes;
alter table public.reading_progress add constraint reading_progress_sizes check (
      char_length(book) between 1 and 100
  and case when jsonb_typeof(items) = 'array'
           then jsonb_array_length(items) <= 50000 and octet_length(items::text) <= 2000000
           else false end) not valid;

alter table public.reading_time drop constraint if exists reading_time_day_range;
alter table public.reading_time add constraint reading_time_day_range
  check (day between date '2020-01-01' and (now() at time zone 'utc')::date + 1) not valid;

-- Rows per account. A row that is already there is being changed (insert … on conflict do update), not added.
create or replace function public.limit_rows_per_reader() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare _max integer := TG_ARGV[0]::integer; _n integer;
begin
  if TG_TABLE_NAME = 'saved_items' then
    if exists (select 1 from public.saved_items s where s.user_id = new.user_id and s.kind = new.kind and s.item_id = new.item_id) then return new; end if;
    select count(*) into _n from public.saved_items s where s.user_id = new.user_id;
  elsif TG_TABLE_NAME = 'highlights' then
    if exists (select 1 from public.highlights h where h.id = new.id) then return new; end if;
    select count(*) into _n from public.highlights h where h.user_id = new.user_id;
  elsif TG_TABLE_NAME = 'reading_progress' then
    if exists (select 1 from public.reading_progress p where p.user_id = new.user_id and p.book = new.book) then return new; end if;
    select count(*) into _n from public.reading_progress p where p.user_id = new.user_id;
  else
    return new;
  end if;
  if _n >= _max then
    raise exception 'This account already holds the most rows allowed in % (%)', TG_TABLE_NAME, _max using errcode = '54000';
  end if;
  return new;
end $$;
drop trigger if exists saved_items_limit      on public.saved_items;
drop trigger if exists highlights_limit       on public.highlights;
drop trigger if exists reading_progress_limit on public.reading_progress;
create trigger saved_items_limit      before insert on public.saved_items      for each row execute function public.limit_rows_per_reader('10000');
create trigger highlights_limit       before insert on public.highlights       for each row execute function public.limit_rows_per_reader('20000');
create trigger reading_progress_limit before insert on public.reading_progress for each row execute function public.limit_rows_per_reader('1000');

-- The profile name (from the sign-up) is cut, never refused: a sign-up must not fail on a long name.
create or replace function public.profiles_clip_name() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  new.display_name := left(new.display_name, 120);
  return new;
end $$;
drop trigger if exists profiles_clip_name on public.profiles;
create trigger profiles_clip_name before insert or update of display_name on public.profiles
  for each row execute function public.profiles_clip_name();

revoke execute on function public.limit_rows_per_reader(), public.profiles_clip_name() from public, anon, authenticated;

-- ───────────────────────────────────────────────────────────── 3. reading time: sections and days
alter table public.reading_time drop constraint if exists reading_time_section_check;
alter table public.reading_time add constraint reading_time_section_check
  check (section in ('scriptures', 'books', 'talks', 'letters', 'songs', 'qa', 'knowledge', 'explore', 'other'));

-- As in 0001, but a day outside 2020-01-01 … tomorrow (a device with a wrong clock) is skipped instead of failing
-- the whole request.
create or replace function public.upsert_reading_time(p_day date, p_section text, p_seconds integer)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.reading_time as rt (user_id, day, section, seconds, updated_at)
  select (select auth.uid()), p_day, p_section, least(greatest(p_seconds, 0), 86400), now()
  where p_day between date '2020-01-01' and (now() at time zone 'utc')::date + 1
  on conflict (user_id, day, section) do update
    set seconds = greatest(rt.seconds, excluded.seconds),
        updated_at = case when excluded.seconds > rt.seconds then now() else rt.updated_at end;
$$;

create or replace function public.upsert_reading_time_batch(p_rows jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.reading_time as rt (user_id, day, section, seconds, updated_at)
  select (select auth.uid()), r.day, r.section, max(least(greatest(r.seconds, 0), 86400)), now()
  from jsonb_to_recordset(p_rows) as r(day date, section text, seconds integer)
  where r.day is not null and r.section is not null and r.seconds is not null
    and r.day between date '2020-01-01' and (now() at time zone 'utc')::date + 1
  group by r.day, r.section
  on conflict (user_id, day, section) do update
    set seconds = greatest(rt.seconds, excluded.seconds),
        updated_at = case when excluded.seconds > rt.seconds then now() else rt.updated_at end;
$$;

revoke execute on function public.upsert_reading_time(date, text, integer) from public, anon;
revoke execute on function public.upsert_reading_time_batch(jsonb)         from public, anon;
grant  execute on function public.upsert_reading_time(date, text, integer) to authenticated;
grant  execute on function public.upsert_reading_time_batch(jsonb)         to authenticated;

-- ───────────────────────────────────────────────────────────── 4. has_role: own role only, unless administrator
create or replace function public.has_role(_user_id uuid, _role text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(
           (_user_id = auth.uid() or exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin'))
           and exists (select 1 from public.user_roles r where r.user_id = _user_id and r.role = _role),
           false);
$$;

-- ───────────────────────────────────────────────────────────── 5–6. one change at a time; never without an administrator
-- Raises when _leaving is an administrator and no other approved administrator would remain.
create or replace function public.access_keep_an_admin(_leaving uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.user_roles r where r.user_id = _leaving and r.role = 'admin')
     and not exists (select 1 from public.user_roles r join public.user_access a on a.user_id = r.user_id
                     where r.role = 'admin' and a.status = 'approved' and r.user_id <> _leaving) then
    raise exception 'The library would be left without an administrator' using errcode = '42501';
  end if;
end $$;

-- 74260312: one change of access, roles or accounts at a time (0003 uses 74260311 for the first-administrator rule).
-- After waiting for it, each function checks again that the caller is still an administrator: another administrator
-- may have removed them meanwhile.
create or replace function public.admin_set_access(p_user uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare _me uuid := public.access_require_admin(); _email text;
begin
  if p_status is null or p_status not in ('pending', 'approved', 'blocked') then raise exception 'Unknown status'; end if;
  if p_user = _me then raise exception 'You cannot change your own access'; end if;
  perform pg_advisory_xact_lock(74260312);
  perform public.access_require_admin();
  if p_status <> 'approved' then perform public.access_keep_an_admin(p_user); end if;
  -- without a new note the earlier one stays (restoring access keeps the reason given at the block)
  update public.user_access set status = p_status, note = coalesce(p_note, note), decided_by = _me, decided_at = now()
    where user_id = p_user returning email into _email;
  if not found then raise exception 'Unknown user'; end if;
  if p_status <> 'approved' then delete from public.user_roles where user_id = p_user; end if;  -- only approved users can be admins
  perform public.access_log('set_access', p_user, _email, p_status || coalesce(' — ' || p_note, ''));
end $$;

create or replace function public.admin_set_admin(p_user uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare _me uuid := public.access_require_admin(); _email text;
begin
  if p_user = _me then raise exception 'You cannot change your own administrator role'; end if;
  perform pg_advisory_xact_lock(74260312);
  perform public.access_require_admin();
  select a.email into _email from public.user_access a where a.user_id = p_user and a.status = 'approved';
  if not found then raise exception 'Approve this user first'; end if;
  if p_admin then insert into public.user_roles (user_id, role, granted_by) values (p_user, 'admin', _me) on conflict do nothing;
  else
    perform public.access_keep_an_admin(p_user);
    delete from public.user_roles where user_id = p_user and role = 'admin';
  end if;
  perform public.access_log('set_admin', p_user, _email, case when p_admin then 'granted' else 'removed' end);
end $$;

-- ───────────────────────────────────────────────────────────── 7. removing a person
-- Removes the login and, through "on delete cascade", every row of the person: profile, reading time, bookmarks,
-- progress, highlights, the access record and any role. Their address leaves the allow-list (or they would be let in
-- again at once) and is blanked in the history; the history keeps what happened, under the account's id.
create or replace function public.access_forget(_uid uuid, _how text) returns void
language plpgsql security definer set search_path = '' as $$
declare _email text; _actor uuid := auth.uid();
begin
  select lower(u.email) into _email from auth.users u where u.id = _uid;
  if not found then raise exception 'Unknown user'; end if;
  _email := coalesce(_email, (select a.email from public.user_access a where a.user_id = _uid));
  if _email is not null then delete from public.access_allowlist where email = _email; end if;
  update public.access_audit set target_email = null
    where target_email is not null and (target_user = _uid or (_email is not null and target_email = _email));
  update public.access_audit set actor_email = null where actor = _uid and actor_email is not null;
  delete from auth.users where id = _uid;
  insert into public.access_audit (actor, actor_email, action, target_user, target_email, detail)
  values (_actor,
          case when _actor is distinct from _uid then (select a.email from public.user_access a where a.user_id = _actor) end,
          'remove_account', _uid, null, _how);
end $$;

-- The person themselves: while waiting (this withdraws the request), blocked or approved.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare _uid uuid := auth.uid();
begin
  if _uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(74260312);
  perform public.access_keep_an_admin(_uid);
  perform public.access_forget(_uid, 'by the person');
end $$;

-- An administrator removes someone else (never themselves: that is delete_my_account).
create or replace function public.admin_remove_person(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare _me uuid := public.access_require_admin();
begin
  if p_user is null or p_user = _me then raise exception 'Use "Delete my account" to remove yourself'; end if;
  perform pg_advisory_xact_lock(74260312);
  perform public.access_require_admin();
  perform public.access_keep_an_admin(p_user);
  perform public.access_forget(p_user, 'by an administrator');
end $$;

-- Requests nobody decided within p_days days (at least 30) are removed like admin_remove_person. Returns how many.
create or replace function public.admin_remove_old_requests(p_days integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare _n integer := 0; _u uuid;
begin
  perform public.access_require_admin();
  if p_days is null or p_days < 30 then raise exception 'Keep requests for at least 30 days'; end if;
  perform pg_advisory_xact_lock(74260312);
  perform public.access_require_admin();
  for _u in
    select a.user_id from public.user_access a
     where a.status = 'pending' and a.decided_at is null and a.requested_at < now() - make_interval(days => p_days)
       and not exists (select 1 from public.user_roles r where r.user_id = a.user_id)
  loop
    perform public.access_forget(_u, 'request not answered in ' || p_days || ' days');
    _n := _n + 1;
  end loop;
  return _n;
end $$;

-- ───────────────────────────────────────────────────────────── 8. "Delete my data" also clears the profile name
create or replace function public.delete_my_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.reading_time     where user_id = (select auth.uid());
  delete from public.saved_items      where user_id = (select auth.uid());
  delete from public.reading_progress where user_id = (select auth.uid());
  delete from public.highlights       where user_id = (select auth.uid());
  update public.profiles set daily_goal_minutes = 15, display_name = null where id = (select auth.uid());
$$;

-- ───────────────────────────────────────────────────────────── privileges
revoke execute on function public.delete_my_data() from public, anon;
grant  execute on function public.delete_my_data() to authenticated;
revoke execute on function public.access_keep_an_admin(uuid), public.access_forget(uuid, text) from public, anon, authenticated;
revoke execute on function public.has_role(uuid, text), public.admin_set_access(uuid, text, text), public.admin_set_admin(uuid, boolean),
  public.delete_my_account(), public.admin_remove_person(uuid), public.admin_remove_old_requests(integer) from public, anon;
grant  execute on function public.has_role(uuid, text), public.admin_set_access(uuid, text, text), public.admin_set_admin(uuid, boolean),
  public.delete_my_account(), public.admin_remove_person(uuid), public.admin_remove_old_requests(integer) to authenticated;
