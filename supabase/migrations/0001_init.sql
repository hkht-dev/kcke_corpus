-- Vāṇī Atlas — optional personal layer (reading time, bookmarks & notes, reading progress).
-- Safe to run more than once. Every table has Row Level Security: a signed-in reader can only
-- read and write rows whose user_id is their own auth.uid(); anonymous visitors can touch nothing.

-- ───────────────────────────────────────────────────────────── tables
create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  display_name       text,
  daily_goal_minutes integer not null default 15 check (daily_goal_minutes between 1 and 240),
  created_at         timestamptz not null default now()
);

-- Seconds of ACTIVE reading per local calendar day and site section.
create table if not exists public.reading_time (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day        date not null,
  section    text not null check (section in ('scriptures', 'books', 'talks', 'qa', 'letters', 'explore', 'other')),
  seconds    integer not null default 0 check (seconds between 0 and 86400),
  updated_at timestamptz not null default now(),
  primary key (user_id, day, section)
);

-- Bookmarks with an optional private note.
create table if not exists public.saved_items (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind     text not null,          -- verse | chapter | lecture | letter | qa | word | place | person
  item_id  text not null,
  title    text,
  href     text,
  note     text,
  saved_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);

-- What has been opened, as one compact JSON array of ids per book
-- (book = 'v:BG' verses, 'c:BG' chapters, 'p:POY' prose chapters, 'lectures', 'letters').
create table if not exists public.reading_progress (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book       text not null,
  items      jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (user_id, book)
);

-- ───────────────────────────────────────────────────────────── row level security
alter table public.profiles         enable row level security;
alter table public.reading_time     enable row level security;
alter table public.saved_items      enable row level security;
alter table public.reading_progress enable row level security;

drop policy if exists "profiles: read own"   on public.profiles;
drop policy if exists "profiles: insert own" on public.profiles;
drop policy if exists "profiles: update own" on public.profiles;
drop policy if exists "profiles: delete own" on public.profiles;
create policy "profiles: read own"   on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: insert own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles: update own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles: delete own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

drop policy if exists "reading_time: read own"   on public.reading_time;
drop policy if exists "reading_time: insert own" on public.reading_time;
drop policy if exists "reading_time: update own" on public.reading_time;
drop policy if exists "reading_time: delete own" on public.reading_time;
create policy "reading_time: read own"   on public.reading_time for select to authenticated using ((select auth.uid()) = user_id);
create policy "reading_time: insert own" on public.reading_time for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "reading_time: update own" on public.reading_time for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "reading_time: delete own" on public.reading_time for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "saved_items: read own"   on public.saved_items;
drop policy if exists "saved_items: insert own" on public.saved_items;
drop policy if exists "saved_items: update own" on public.saved_items;
drop policy if exists "saved_items: delete own" on public.saved_items;
create policy "saved_items: read own"   on public.saved_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "saved_items: insert own" on public.saved_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "saved_items: update own" on public.saved_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "saved_items: delete own" on public.saved_items for delete to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "reading_progress: read own"   on public.reading_progress;
drop policy if exists "reading_progress: insert own" on public.reading_progress;
drop policy if exists "reading_progress: update own" on public.reading_progress;
drop policy if exists "reading_progress: delete own" on public.reading_progress;
create policy "reading_progress: read own"   on public.reading_progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "reading_progress: insert own" on public.reading_progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "reading_progress: update own" on public.reading_progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "reading_progress: delete own" on public.reading_progress for delete to authenticated using ((select auth.uid()) = user_id);

-- Table privileges: signed-in readers only (RLS above narrows them to their own rows); nothing for anon.
revoke all on public.profiles, public.reading_time, public.saved_items, public.reading_progress from anon;
grant select, insert, update, delete on public.profiles, public.reading_time, public.saved_items, public.reading_progress to authenticated;

-- ───────────────────────────────────────────────────────────── profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────────────────────────────────────────── RPCs (run as the caller, so RLS still applies)
-- Monotonic upsert: a device can only ever raise a day's seconds, so two devices never lose time.
create or replace function public.upsert_reading_time(p_day date, p_section text, p_seconds integer)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.reading_time as rt (user_id, day, section, seconds, updated_at)
  values ((select auth.uid()), p_day, p_section, least(greatest(p_seconds, 0), 86400), now())
  on conflict (user_id, day, section) do update
    set seconds = greatest(rt.seconds, excluded.seconds),
        updated_at = case when excluded.seconds > rt.seconds then now() else rt.updated_at end;
$$;

-- Same rule for many rows at once: p_rows = [{"day":"2026-01-31","section":"talks","seconds":420}, …]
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
  group by r.day, r.section
  on conflict (user_id, day, section) do update
    set seconds = greatest(rt.seconds, excluded.seconds),
        updated_at = case when excluded.seconds > rt.seconds then now() else rt.updated_at end;
$$;

-- Progress only grows: store the union of what the account has and what the device sends.
create or replace function public.merge_reading_progress(p_book text, p_items jsonb)
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.reading_progress as rp (user_id, book, items, updated_at)
  values ((select auth.uid()), p_book, coalesce(p_items, '[]'::jsonb), now())
  on conflict (user_id, book) do update
    set items = (
          select coalesce(jsonb_agg(distinct x.value), '[]'::jsonb)
          from jsonb_array_elements_text(rp.items || excluded.items) as x(value)
        ),
        updated_at = now();
$$;

-- "Delete my data": removes every personal row of the caller and resets the profile (the login itself remains).
create or replace function public.delete_my_data()
returns void
language sql
security invoker
set search_path = ''
as $$
  delete from public.reading_time     where user_id = (select auth.uid());
  delete from public.saved_items      where user_id = (select auth.uid());
  delete from public.reading_progress where user_id = (select auth.uid());
  update public.profiles set daily_goal_minutes = 15 where id = (select auth.uid());
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.upsert_reading_time(date, text, integer) from public, anon;
revoke execute on function public.upsert_reading_time_batch(jsonb)         from public, anon;
revoke execute on function public.merge_reading_progress(text, jsonb)      from public, anon;
revoke execute on function public.delete_my_data()                         from public, anon;
grant  execute on function public.upsert_reading_time(date, text, integer) to authenticated;
grant  execute on function public.upsert_reading_time_batch(jsonb)         to authenticated;
grant  execute on function public.merge_reading_progress(text, jsonb)      to authenticated;
grant  execute on function public.delete_my_data()                         to authenticated;
