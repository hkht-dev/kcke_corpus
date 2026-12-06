-- Vāṇī Atlas — locked site: only people an administrator has approved may enter.
-- Idempotent (safe to re-run — but read the order rule below). Users can READ their own state but never change it;
-- every write goes through the security-definer functions below. Anonymous visitors get nothing. Existing tables are
-- untouched.
--
-- ORDER RULE: the files apply in order, 0001 to the newest. A later file replaces functions of this one — 0005
-- (prepared in docs/owner/0005_lock_rules.sql) replaces has_role, admin_set_access and admin_set_admin — so running
-- THIS file again after it puts back the older ones: has_role then tells any signed-in person who is an administrator
-- (audit A8a-12), and two administrators acting at the same moment can again leave the library without one (A8a-07).
-- After re-running this file, run every later file again, in order (0004, 0005, …). Tested by
-- supabase/tests/test_rules.sh (section 5c).
--
-- BOOTSTRAP — read before running: while no administrator has ever existed, the FIRST person who signs in with
-- a confirmed email becomes administrator + approved (once only). Sign in yourself right after running this.
-- To reserve that seat for one address, run this right AFTER the migration and before anyone signs in:
--   insert into public.access_allowlist (email, note) values ('owner@example.org', 'owner');
-- While the allow-list is not empty, only a listed email can take the seat.

create table if not exists public.user_access (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  email        text,                                   -- copy of the sign-in email (lower case) for the admin list
  status       text not null default 'pending' check (status in ('pending', 'approved', 'blocked')),
  note         text,
  decided_by   uuid references auth.users (id) on delete set null,
  decided_at   timestamptz,                            -- null = nobody has decided yet
  requested_at timestamptz not null default now()
);
create table if not exists public.user_roles (
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       text not null check (role in ('admin')),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);
create table if not exists public.access_allowlist (   -- emails approved before they sign up
  email    text primary key check (email = lower(email)),
  note     text,
  added_by uuid references auth.users (id) on delete set null,
  added_at timestamptz not null default now()
);
create table if not exists public.access_audit (       -- append-only trail of every decision
  id           bigint generated always as identity primary key,
  at           timestamptz not null default now(),
  actor        uuid,                                   -- null = automatic (sign-up trigger)
  actor_email  text,
  action       text not null,  -- request | bootstrap_admin | auto_approve | set_access | allow_email | remove_email | set_admin
  target_user  uuid,
  target_email text,
  detail       text
);

-- Role check used by the policies. Security definer, so reading user_roles here cannot recurse into RLS.
create or replace function public.has_role(_user_id uuid, _role text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role);
$$;

-- Row level security: SELECT only (own row, or everything for admins). No write policy exists on any table.
alter table public.user_access      enable row level security;
alter table public.user_roles       enable row level security;
alter table public.access_allowlist enable row level security;
alter table public.access_audit     enable row level security;
drop policy if exists "user_access: read own or admin" on public.user_access;
drop policy if exists "user_roles: read own or admin"  on public.user_roles;
drop policy if exists "access_allowlist: admins read"  on public.access_allowlist;
drop policy if exists "access_audit: admins read"      on public.access_audit;
create policy "user_access: read own or admin" on public.user_access for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
create policy "user_roles: read own or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or public.has_role((select auth.uid()), 'admin'));
create policy "access_allowlist: admins read" on public.access_allowlist for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'));
create policy "access_audit: admins read" on public.access_audit for select to authenticated
  using (public.has_role((select auth.uid()), 'admin'));
revoke all on public.user_access, public.user_roles, public.access_allowlist, public.access_audit from anon, authenticated;
grant select on public.user_access, public.user_roles, public.access_allowlist, public.access_audit to authenticated;

-- Internal helpers (not callable by clients).
create or replace function public.access_log(_action text, _user uuid, _email text, _detail text) returns void
language sql security definer set search_path = '' as $$
  insert into public.access_audit (actor, actor_email, action, target_user, target_email, detail)
  values ((select auth.uid()), (select a.email from public.user_access a where a.user_id = (select auth.uid())), _action, _user, _email, _detail);
$$;
create or replace function public.access_require_admin() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.has_role(auth.uid(), 'admin') then
    raise exception 'Administrators only' using errcode = '42501';
  end if;
  return auth.uid();
end $$;
-- Enrols a user (pending) and applies the automatic rules: bootstrap administrator, allow-list. Returns the status.
create or replace function public.access_sync(_uid uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare _email text; _confirmed boolean; _status text; _decided timestamptz;
begin
  select lower(u.email), u.email_confirmed_at is not null into _email, _confirmed from auth.users u where u.id = _uid;
  if not found then return 'pending'; end if;
  insert into public.user_access (user_id, email) values (_uid, _email) on conflict (user_id) do nothing;
  if found then perform public.access_log('request', _uid, _email, null); end if;
  update public.user_access set email = _email where user_id = _uid and email is distinct from _email;
  select a.status, a.decided_at into _status, _decided from public.user_access a where a.user_id = _uid;
  if _decided is not null or not coalesce(_confirmed, false) then return _status; end if;  -- decided already, or email unproven
  perform pg_advisory_xact_lock(74260311);                                                  -- one bootstrap at a time
  if not exists (select 1 from public.user_roles where role = 'admin')
     and not exists (select 1 from public.access_audit where action = 'bootstrap_admin')
     and (not exists (select 1 from public.access_allowlist) or exists (select 1 from public.access_allowlist l where l.email = _email)) then
    insert into public.user_roles (user_id, role) values (_uid, 'admin') on conflict do nothing;
    update public.user_access set status = 'approved', decided_at = now(), note = 'First account: administrator' where user_id = _uid;
    perform public.access_log('bootstrap_admin', _uid, _email, 'no administrator existed yet');
    return 'approved';
  elsif exists (select 1 from public.access_allowlist l where l.email = _email) then
    update public.user_access set status = 'approved', decided_at = now(), note = 'Pre-approved email' where user_id = _uid;
    perform public.access_log('auto_approve', _uid, _email, 'email on the allow-list');
    return 'approved';
  end if;
  return _status;
end $$;
-- Sign-up trigger: runs when an account is created with a confirmed email, or confirms it (magic link clicked).
create or replace function public.handle_new_user_access() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null then
    begin perform public.access_sync(new.id); exception when others then null; end;  -- never block a sign-up
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created_access on auth.users;
create trigger on_auth_user_created_access after insert or update of email_confirmed_at on auth.users
  for each row execute function public.handle_new_user_access();

-- Client RPCs. my_access() is the only one a non-admin can use.
create or replace function public.my_access() returns json
language plpgsql security definer set search_path = '' as $$
declare _uid uuid := auth.uid(); _status text;
begin
  if _uid is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  _status := public.access_sync(_uid);
  return json_build_object('status', _status, 'is_admin', public.has_role(_uid, 'admin'), 'user_id', _uid,
    'email', (select a.email from public.user_access a where a.user_id = _uid));
end $$;
create or replace function public.admin_list_users()
returns table (user_id uuid, email text, status text, is_admin boolean, note text, requested_at timestamptz, decided_at timestamptz, decided_by_email text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.access_require_admin();
  return query
    select a.user_id, a.email, a.status, public.has_role(a.user_id, 'admin'), a.note, a.requested_at, a.decided_at, d.email
    from public.user_access a left join public.user_access d on d.user_id = a.decided_by
    order by (a.status = 'pending') desc, a.requested_at desc;
end $$;
create or replace function public.admin_set_access(p_user uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare _me uuid := public.access_require_admin(); _email text;
begin
  if p_status is null or p_status not in ('pending', 'approved', 'blocked') then raise exception 'Unknown status'; end if;
  if p_user = _me then raise exception 'You cannot change your own access'; end if;
  update public.user_access set status = p_status, note = p_note, decided_by = _me, decided_at = now()
    where user_id = p_user returning email into _email;
  if not found then raise exception 'Unknown user'; end if;
  if p_status <> 'approved' then delete from public.user_roles where user_id = p_user; end if;  -- only approved users can be admins
  perform public.access_log('set_access', p_user, _email, p_status || coalesce(' — ' || p_note, ''));
end $$;
create or replace function public.admin_allow_email(p_email text, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare _me uuid := public.access_require_admin(); _e text := lower(trim(p_email));
begin
  if _e is null or _e !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'Not an email address: %', p_email; end if;
  insert into public.access_allowlist (email, note, added_by) values (_e, p_note, _me)
    on conflict (email) do update set note = excluded.note;
  update public.user_access set status = 'approved', note = coalesce(p_note, 'Pre-approved email'), decided_by = _me, decided_at = now()
    where email = _e and status = 'pending';                                                -- someone already waiting with this email
  perform public.access_log('allow_email', null, _e, p_note);
end $$;
create or replace function public.admin_remove_email(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.access_require_admin();
  delete from public.access_allowlist where email = lower(trim(p_email));   -- people already approved keep their access
  perform public.access_log('remove_email', null, lower(trim(p_email)), null);
end $$;
create or replace function public.admin_set_admin(p_user uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare _me uuid := public.access_require_admin(); _email text;
begin
  if p_user = _me then raise exception 'You cannot change your own administrator role'; end if;
  select a.email into _email from public.user_access a where a.user_id = p_user and a.status = 'approved';
  if not found then raise exception 'Approve this user first'; end if;
  if p_admin then insert into public.user_roles (user_id, role, granted_by) values (p_user, 'admin', _me) on conflict do nothing;
  else delete from public.user_roles where user_id = p_user and role = 'admin'; end if;
  perform public.access_log('set_admin', p_user, _email, case when p_admin then 'granted' else 'removed' end);
end $$;

revoke execute on function public.has_role(uuid, text), public.access_log(text, uuid, text, text), public.access_require_admin(),
  public.access_sync(uuid), public.handle_new_user_access(), public.my_access(), public.admin_list_users(),
  public.admin_set_access(uuid, text, text), public.admin_allow_email(text, text), public.admin_remove_email(text),
  public.admin_set_admin(uuid, boolean) from public, anon, authenticated;
grant execute on function public.has_role(uuid, text), public.my_access(), public.admin_list_users(),
  public.admin_set_access(uuid, text, text), public.admin_allow_email(text, text), public.admin_remove_email(text),
  public.admin_set_admin(uuid, boolean) to authenticated;

-- Accounts that already exist start as pending (the bootstrap rule above applies at their next sign-in).
insert into public.user_access (user_id, email)
  select u.id, lower(u.email) from auth.users u where u.email_confirmed_at is not null
  on conflict (user_id) do nothing;
