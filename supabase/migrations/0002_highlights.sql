-- Vāṇī Atlas — highlights & private notes (optional account sync for src/features/highlights).
-- Safe to run more than once. Row Level Security: a signed-in reader can only read and write rows whose
-- user_id is their own auth.uid(); anonymous visitors can touch nothing. Without an account the same data
-- simply lives in the browser (localStorage key `vani-highlights`).
-- Order rule: the files apply in order, 0001 to the newest. 0004 replaces delete_my_data() of 0001 so that it also
-- clears highlights, and 0005 (prepared in docs/owner/0005_lock_rules.sql) adds rules on top of this table (only
-- approved readers write; at most 20,000 rows per account). After re-running this file, run every later file again,
-- in order. Tested by supabase/tests/test_rules.sh.

-- ───────────────────────────────────────────────────────────── table
create table if not exists public.highlights (
  id         uuid primary key default gen_random_uuid(),            -- generated on the device, so offline edits keep their identity
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  path       text not null,                                         -- page the passage is on, e.g. /verse/BG_02_13
  anchor     text,                                                  -- nearest element id, e.g. p3 (purport paragraph) or S04 (lecture segment)
  quote      text not null,                                         -- the highlighted passage
  prefix     text not null default '',                              -- ≈32 characters before / after the quote: lets the client
  suffix     text not null default '',                              --   re-find the passage if the page changes
  color      smallint not null default 1 check (color between 1 and 4),
  note       text not null default '',                              -- private note (empty = plain highlight)
  title      text not null default '',                              -- the page's <h1> when it was highlighted
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),                    -- client edit time: the last-write-wins key
  constraint highlights_path_len  check (char_length(path)  <= 500),
  constraint highlights_quote_len check (char_length(quote) between 1 and 20000),
  constraint highlights_note_len  check (char_length(note)  <= 8000)
);

create index if not exists highlights_user_path_idx on public.highlights (user_id, path);

-- ───────────────────────────────────────────────────────────── last write wins
-- Two devices may edit the same highlight while one of them is offline. A stale write (older updated_at than
-- the stored row) is ignored instead of clobbering the newer edit; ownership and creation time never change.
create or replace function public.highlights_last_write_wins()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.updated_at < old.updated_at then
    return old;
  end if;
  new.user_id    := old.user_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists highlights_last_write_wins on public.highlights;
create trigger highlights_last_write_wins
  before update on public.highlights
  for each row execute function public.highlights_last_write_wins();

-- ───────────────────────────────────────────────────────────── row level security
alter table public.highlights enable row level security;

drop policy if exists "highlights: read own"   on public.highlights;
drop policy if exists "highlights: insert own" on public.highlights;
drop policy if exists "highlights: update own" on public.highlights;
drop policy if exists "highlights: delete own" on public.highlights;
create policy "highlights: read own"   on public.highlights for select to authenticated using ((select auth.uid()) = user_id);
create policy "highlights: insert own" on public.highlights for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "highlights: update own" on public.highlights for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "highlights: delete own" on public.highlights for delete to authenticated using ((select auth.uid()) = user_id);

-- Table privileges: signed-in readers only (RLS above narrows them to their own rows); nothing for anon.
revoke all on public.highlights from anon;
grant select, insert, update, delete on public.highlights to authenticated;
revoke execute on function public.highlights_last_write_wins() from public, anon, authenticated;
