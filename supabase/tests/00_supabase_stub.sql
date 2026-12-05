-- =============================================================================
-- LOCAL TEST STUB - NEVER RUN THIS ON SUPABASE.
--
-- Emulates the small part of a Supabase database that supabase/migrations/*.sql
-- relies on, so the migrations and supabase/tests/rls_test.sql can be run on a
-- throwaway local PostgreSQL cluster (see docs/backend-qa.md):
--   * roles anon, authenticated, service_role, authenticator
--   * schema auth with a minimal auth.users table and auth.uid() / auth.jwt() /
--     auth.role() reading request.jwt.claims / request.jwt.claim.* like Supabase
--   * schema extensions with pgcrypto
--   * Supabase-like grants and default privileges on schema public, so the
--     REVOKEs in the migrations are meaningful.
-- On a real Supabase project all of this already exists (and differs in detail).
-- Run as a superuser on an EMPTY database.
-- =============================================================================

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator login noinherit;
  end if;
end $$;

grant anon, authenticated, service_role to authenticator;

-- extensions schema + pgcrypto (Supabase installs extensions there)
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;

-- auth schema ------------------------------------------------------------------
create schema if not exists auth;

create table if not exists auth.users (
  id                 uuid primary key,
  email              text,
  email_confirmed_at timestamptz,
  aud                text,
  role               text
);

create or replace function auth.uid() returns uuid
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

create or replace function auth.role() returns text
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$$;

create or replace function auth.jwt() returns jsonb
language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')
  )::jsonb
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.role(), auth.jwt() to anon, authenticated, service_role;

-- public schema: Supabase grants usage plus ALL on new objects to the API roles.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant all on functions to anon, authenticated, service_role;
