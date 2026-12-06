-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
-- TEST FILE — NEVER RUN IT ON SUPABASE, ON LOVABLE CLOUD OR IN LOVABLE'S SQL EDITOR. Only supabase/tests/test_rules.sh
-- runs it, on a throwaway PostgreSQL 16 that it starts for the purpose. This file imitates what Supabase provides
-- (roles, the auth schema, auth.users, auth.uid()); seed.sql and checks.sql, which follow it, add made-up accounts and
-- functions that anyone may call: they act for any user and run any SQL with full rights. All three stop at their
-- first statements unless the session has  vani.rules_test = 'throwaway', which only test_rules.sh sets — never set
-- it on a real database.
-- ═══════════════════════════════════════════════════════════════════════════════════════════════════════════════
\set ON_ERROR_STOP on
do $$ begin
  if coalesce(current_setting('vani.rules_test', true), '') <> 'throwaway' then
    raise exception 'supabase/tests/supabase_shim.sql is a test file for supabase/tests/test_rules.sh only: never run it on Supabase or Lovable Cloud.';
  end if;
end $$;
-- A small stand-in for what Supabase provides — roles, the auth schema, auth.users, auth.uid().
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  email_confirmed_at timestamptz,
  raw_user_meta_data jsonb default '{}'::jsonb
);
create table if not exists auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade);
create or replace function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
                  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- Supabase's default: new functions in public are executable by anon and authenticated (the migrations revoke).
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
