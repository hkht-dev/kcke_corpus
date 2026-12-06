-- A14-22 (an idea, for the owner to decide) — a waiting person may leave ONE line for the administrators
-- ("who invited me"), once, while waiting; the administrators see it beside the request.
--
-- Only the owner applies this: in the Lovable project (Cloud → Database → SQL editor), after
-- supabase/migrations/0003_access.sql. Nothing in the app uses it yet, and the app works the same before and after:
-- the only visible change is one more column in admin_list_users(), which today's page ignores. Once it is applied,
-- the gate-client package adds the one-line field to the waiting screen and shows the line on the Requests tab.
-- The line is written by the person themselves, is at most 200 characters, cannot be changed afterwards, and is read
-- only by administrators (through admin_list_users, which refuses everyone else).

alter table public.user_access add column if not exists message text;
alter table public.user_access drop constraint if exists user_access_message_len;
alter table public.user_access add constraint user_access_message_len check (message is null or char_length(message) <= 200);

create or replace function public.set_my_access_message(p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare _m text := nullif(btrim(coalesce(p_message, '')), '');
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if _m is null then raise exception 'The line is empty'; end if;
  if char_length(_m) > 200 then raise exception 'At most 200 characters'; end if;
  update public.user_access set message = _m
    where user_id = auth.uid() and status = 'pending' and message is null;
  if not found then raise exception 'A line can be left once, while waiting'; end if;
end $$;

-- the list the administrators read gains the column (a changed result type needs drop + create)
drop function if exists public.admin_list_users();
create function public.admin_list_users()
returns table (user_id uuid, email text, status text, is_admin boolean, note text, requested_at timestamptz, decided_at timestamptz, decided_by_email text, message text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.access_require_admin();
  return query
    select a.user_id, a.email, a.status, public.has_role(a.user_id, 'admin'), a.note, a.requested_at, a.decided_at, d.email, a.message
    from public.user_access a left join public.user_access d on d.user_id = a.decided_by
    order by (a.status = 'pending') desc, a.requested_at desc;
end $$;

revoke all on function public.admin_list_users(), public.set_my_access_message(text) from public, anon, authenticated;
grant execute on function public.admin_list_users(), public.set_my_access_message(text) to authenticated;
