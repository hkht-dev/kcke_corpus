-- Vāṇī Atlas — "Delete my data" also removes the reader's highlights and private notes.
-- The highlights table arrived in 0002, after delete_my_data() was written in 0001; this closes the gap.
-- Safe to run more than once. Runs as the caller, so row level security still applies (own rows only).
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
  update public.profiles set daily_goal_minutes = 15 where id = (select auth.uid());
$$;

revoke execute on function public.delete_my_data() from public, anon;
grant  execute on function public.delete_my_data() to authenticated;
