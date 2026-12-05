-- =============================================================================
-- Spokehouse: initial schema, functions, row-level security and grants.
-- Target: Supabase (Postgres 15+/17), Data API on, schemas exposed: public.
-- Run as the `postgres` role (SQL editor or `supabase db push`).
-- Re-runnable: tables use IF NOT EXISTS, functions CREATE OR REPLACE,
-- policies are dropped and recreated, grants are revoked and re-granted.
-- NOTE: IF NOT EXISTS does not alter an existing table. Changing a column or
-- constraint later needs a new numbered migration (0003_..., etc.).
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 0. Private schema for helpers. Not exposed by the Data API (only `public`
--    is in the exposed-schemas list), so nothing in here is callable via REST.
-- -----------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
-- RLS policies evaluated for signed-in users call private.is_staff().
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- 1. Tables
-- -----------------------------------------------------------------------------

-- Staff (mechanics). Rows are added by hand in the SQL editor (see backend-plan.md).
create table if not exists public.staff (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

-- Refurbished bikes for sale. Presentation details (SVG colour) stay in the frontend.
create table if not exists public.bikes (
  id                 text primary key check (id ~ '^[a-z0-9-]{1,40}$'),
  name               text not null check (char_length(name) between 1 and 80),
  type               text not null check (char_length(type) between 1 and 60),
  year               smallint not null check (year between 1900 and 2100),
  frame_size         text not null check (char_length(frame_size) <= 40),
  wheel_size         text not null check (char_length(wheel_size) <= 20),
  gears              text not null check (char_length(gears) <= 60),
  brakes             text not null check (char_length(brakes) <= 60),
  weight_kg          numeric(4,1) not null check (weight_kg > 0 and weight_kg < 100),
  condition          text not null check (condition in ('very-good', 'good', 'used')),
  price_pounds       integer not null check (price_pounds between 1 and 100000),
  status             text not null default 'available'
                       check (status in ('available', 'reserved', 'sold')),
  description        text not null check (char_length(description) <= 300),
  illustration_style text not null check (illustration_style in ('town', 'road', 'gravel', 'ebike', 'kids')),
  sort_order         smallint not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists bikes_status_sort_idx on public.bikes (status, sort_order);

-- Booking requests. Inserted only through public.create_booking().
create table if not exists public.bookings (
  id                  uuid primary key default gen_random_uuid(),
  reference           text not null unique check (reference ~ '^SH-[A-HJ-NP-Z2-9]{6}$'),
  tracking_token_hash bytea not null unique,          -- sha256 of the secret token; token itself is never stored
  user_id             uuid references auth.users (id) on delete set null,
  name                text not null check (char_length(name) between 2 and 80),
  email               text not null check (char_length(email) <= 254 and email = lower(email)),
  phone               text check (phone is null or phone ~ '^\+?[0-9 ()-]{7,20}$'),
  service             text not null check (service in (
                        'flat-repair', 'brake-adjust', 'gear-adjust', 'basic-service',
                        'full-service', 'wheel-build', 'ebike-service', 'bike-fitting',
                        'test-ride', 'other')),
  bike_id             text references public.bikes (id) on delete set null,
  bike_type           text not null check (bike_type in (
                        'town', 'road', 'mountain', 'gravel', 'ebike', 'kids', 'cargo', 'other')),
  preferred_date      date not null,
  slot                text not null check (slot in ('morning', 'afternoon')),
  message             text not null check (char_length(message) between 10 and 1000),
  consent_at          timestamptz not null,
  status              text not null default 'received' check (status in (
                        'received', 'confirmed', 'in_progress', 'ready', 'collected', 'cancelled')),
  customer_note       text check (customer_note is null or char_length(customer_note) <= 500),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists bookings_email_created_idx on public.bookings (email, created_at desc);
create index if not exists bookings_created_idx       on public.bookings (created_at desc);
create index if not exists bookings_user_idx          on public.bookings (user_id) where user_id is not null;
create index if not exists bookings_queue_idx         on public.bookings (status, preferred_date);
create index if not exists bookings_bike_idx          on public.bookings (bike_id) where bike_id is not null;

-- Status history + customer-visible notes. Written only by triggers.
create table if not exists public.booking_events (
  id          bigint generated always as identity primary key,
  booking_id  uuid not null references public.bookings (id) on delete cascade,
  from_status text,
  to_status   text not null,
  note        text,                                   -- customer-visible note at that moment (null if unchanged)
  actor       uuid references auth.users (id) on delete set null,  -- staff user, null = customer/system
  created_at  timestamptz not null default now()
);

create index if not exists booking_events_booking_idx on public.booking_events (booking_id, created_at);

-- -----------------------------------------------------------------------------
-- 2. Helper functions (private schema)
-- -----------------------------------------------------------------------------

-- True when the caller is an active staff member. SECURITY DEFINER so it can
-- read public.staff regardless of the caller's RLS; search_path pinned.
create or replace function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s
    where s.user_id = (select auth.uid()) and s.active
  );
$$;

revoke all on function private.is_staff() from public, anon, authenticated;
grant execute on function private.is_staff() to authenticated;

-- updated_at maintenance (bikes, bookings).
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Enforce the booking status workflow on UPDATE.
create or replace function private.check_booking_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    if not (
         (old.status = 'received'    and new.status in ('confirmed', 'cancelled'))
      or (old.status = 'confirmed'   and new.status in ('in_progress', 'cancelled'))
      or (old.status = 'in_progress' and new.status in ('ready', 'cancelled'))
      or (old.status = 'ready'       and new.status in ('collected', 'cancelled'))
    ) then
      raise exception 'invalid_transition:%->%', old.status, new.status
        using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

-- Log status changes and customer-note changes into booking_events.
-- SECURITY DEFINER: callers get no INSERT grant on booking_events.
create or replace function private.log_booking_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.booking_events (booking_id, from_status, to_status, note, actor)
    values (new.id, null, new.status, null, null);
  elsif new.status is distinct from old.status
     or new.customer_note is distinct from old.customer_note then
    insert into public.booking_events (booking_id, from_status, to_status, note, actor)
    values (
      new.id,
      old.status,
      new.status,
      case when new.customer_note is distinct from old.customer_note then new.customer_note end,
      (select auth.uid())
    );
  end if;
  return null;
end;
$$;

revoke all on function private.touch_updated_at()          from public, anon, authenticated;
revoke all on function private.check_booking_transition()  from public, anon, authenticated;
revoke all on function private.log_booking_event()         from public, anon, authenticated;

-- Random booking reference, e.g. SH-7K3QF9 (unambiguous alphabet, not a secret).
create or replace function private.new_booking_reference()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  ref text;
begin
  loop
    ref := 'SH-';
    for i in 1..6 loop
      ref := ref || substr(alphabet, 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.bookings b where b.reference = ref);
  end loop;
  return ref;
end;
$$;

revoke all on function private.new_booking_reference() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Triggers
-- -----------------------------------------------------------------------------
drop trigger if exists bikes_touch_updated_at on public.bikes;
create trigger bikes_touch_updated_at
  before update on public.bikes
  for each row execute function private.touch_updated_at();

drop trigger if exists bookings_touch_updated_at on public.bookings;
create trigger bookings_touch_updated_at
  before update on public.bookings
  for each row execute function private.touch_updated_at();

drop trigger if exists bookings_check_transition on public.bookings;
create trigger bookings_check_transition
  before update of status on public.bookings
  for each row execute function private.check_booking_transition();

drop trigger if exists bookings_log_event on public.bookings;
create trigger bookings_log_event
  after insert or update of status, customer_note on public.bookings
  for each row execute function private.log_booking_event();

-- -----------------------------------------------------------------------------
-- 4. Public RPCs (exposed through the Data API as /rest/v1/rpc/<name>)
-- -----------------------------------------------------------------------------

-- Anonymous (or signed-in) booking request. Validates everything server-side,
-- applies abuse limits, returns the reference and the one-time tracking token.
-- Errors: SQLSTATE 22023 with message 'invalid:<field>[:<rule>]',
--         SQLSTATE P0001 with message 'rate_limited' or 'busy'.
create or replace function public.create_booking(
  p_name      text,
  p_email     text,
  p_phone     text,
  p_service   text,
  p_bike_type text,
  p_date      date,
  p_slot      text,
  p_message   text,
  p_consent   boolean,
  p_bike_id   text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name    text := btrim(coalesce(p_name, ''));
  v_email   text := lower(btrim(coalesce(p_email, '')));
  v_phone   text := nullif(btrim(coalesce(p_phone, '')), '');
  v_message text := btrim(coalesce(p_message, ''));
  v_bike_id text := nullif(btrim(coalesce(p_bike_id, '')), '');
  v_today   date := (now() at time zone 'Europe/London')::date;
  v_dow     int;
  v_uid     uuid := (select auth.uid());
  v_user_id uuid := null;
  v_ref     text;
  v_token   text;
  v_id      uuid;
begin
  -- Field validation (mirrors docs/plan.md section 2.4) ----------------------
  if char_length(v_name) not between 2 and 80 then
    raise exception 'invalid:name' using errcode = '22023';
  end if;

  if char_length(v_email) > 254
     or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'invalid:email' using errcode = '22023';
  end if;

  if v_phone is not null and v_phone !~ '^\+?[0-9 ()-]{7,20}$' then
    raise exception 'invalid:phone' using errcode = '22023';
  end if;

  if p_service is null or p_service not in (
       'flat-repair', 'brake-adjust', 'gear-adjust', 'basic-service',
       'full-service', 'wheel-build', 'ebike-service', 'bike-fitting',
       'test-ride', 'other') then
    raise exception 'invalid:service' using errcode = '22023';
  end if;

  if p_bike_type is null or p_bike_type not in (
       'town', 'road', 'mountain', 'gravel', 'ebike', 'kids', 'cargo', 'other') then
    raise exception 'invalid:bikeType' using errcode = '22023';
  end if;

  if p_date is null then
    raise exception 'invalid:date:required' using errcode = '22023';
  end if;
  if p_date <= v_today then
    raise exception 'invalid:date:past' using errcode = '22023';
  end if;
  if p_date > v_today + 60 then
    raise exception 'invalid:date:tooFar' using errcode = '22023';
  end if;
  v_dow := extract(isodow from p_date)::int;           -- 1 = Monday ... 7 = Sunday
  if v_dow in (1, 7) then
    raise exception 'invalid:date:closed' using errcode = '22023';
  end if;

  if p_slot is null or p_slot not in ('morning', 'afternoon') then
    raise exception 'invalid:slot' using errcode = '22023';
  end if;
  if v_dow = 6 and p_slot <> 'morning' then
    raise exception 'invalid:slot:saturday' using errcode = '22023';
  end if;

  if char_length(v_message) < 10 then
    raise exception 'invalid:message:short' using errcode = '22023';
  end if;
  if char_length(v_message) > 1000 then
    raise exception 'invalid:message:long' using errcode = '22023';
  end if;

  if p_consent is distinct from true then
    raise exception 'invalid:consent' using errcode = '22023';
  end if;

  if v_bike_id is not null then
    if p_service <> 'test-ride' then
      raise exception 'invalid:bike' using errcode = '22023';
    end if;
    if not exists (select 1 from public.bikes b where b.id = v_bike_id and b.status = 'available') then
      raise exception 'invalid:bike' using errcode = '22023';
    end if;
  end if;

  -- Abuse limits ---------------------------------------------------------------
  -- Serialise concurrent requests for the same email so the count is exact.
  perform pg_advisory_xact_lock(hashtextextended('spokehouse:booking:' || v_email, 0));

  if (select count(*) from public.bookings b
      where b.email = v_email and b.created_at > now() - interval '24 hours') >= 3 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  -- Global ceiling: protects the free-plan database against scripted floods
  -- that rotate email addresses.
  if (select count(*) from public.bookings b
      where b.created_at > now() - interval '1 hour') >= 30 then
    raise exception 'busy' using errcode = 'P0001';
  end if;

  -- Link to the caller's account only if they are signed in with that
  -- (confirmed) email address.
  if v_uid is not null then
    select u.id into v_user_id
    from auth.users u
    where u.id = v_uid
      and u.email_confirmed_at is not null
      and lower(u.email) = v_email;
  end if;

  -- Reference + secret token ---------------------------------------------------
  v_ref   := private.new_booking_reference();
  -- 2 x UUIDv4 = 244 random bits from the server CSPRNG, 64 hex characters.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');

  insert into public.bookings (
    reference, tracking_token_hash, user_id, name, email, phone, service, bike_id,
    bike_type, preferred_date, slot, message, consent_at
  ) values (
    v_ref, sha256(convert_to(v_token, 'UTF8')), v_user_id, v_name, v_email, v_phone,
    p_service, v_bike_id, p_bike_type, p_date, p_slot, v_message, now()
  )
  returning id into v_id;

  return jsonb_build_object('reference', v_ref, 'token', v_token);
end;
$$;

revoke all on function public.create_booking(text, text, text, text, text, date, text, text, boolean, text)
  from public, anon, authenticated;
grant execute on function public.create_booking(text, text, text, text, text, date, text, text, boolean, text)
  to anon, authenticated;

-- Tracking page: returns only non-personal fields, or NULL for unknown tokens.
create or replace function public.get_booking_by_token(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return null;
  end if;

  select jsonb_build_object(
           'reference',      b.reference,
           'service',        b.service,
           'bikeId',         b.bike_id,
           'bikeType',       b.bike_type,
           'preferredDate',  b.preferred_date,
           'slot',           b.slot,
           'status',         b.status,
           'customerNote',   b.customer_note,
           'createdAt',      b.created_at,
           'updatedAt',      b.updated_at,
           'history', coalesce((
              select jsonb_agg(jsonb_build_object(
                       'status', e.to_status, 'note', e.note, 'at', e.created_at)
                     order by e.created_at, e.id)
              from public.booking_events e
              where e.booking_id = b.id), '[]'::jsonb)
         )
    into v_result
  from public.bookings b
  where b.tracking_token_hash = sha256(convert_to(p_token, 'UTF8'));

  return v_result;  -- null when not found
end;
$$;

revoke all on function public.get_booking_by_token(text) from public, anon, authenticated;
grant execute on function public.get_booking_by_token(text) to anon, authenticated;

-- After a customer signs in: attach earlier bookings made with the same
-- confirmed email address to their account. Returns the number linked.
create or replace function public.claim_my_bookings()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := (select auth.uid());
  v_email text;
  v_count integer;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select lower(u.email) into v_email
  from auth.users u
  where u.id = v_uid and u.email_confirmed_at is not null;

  if v_email is null then
    return 0;   -- unconfirmed email: link nothing
  end if;

  update public.bookings b
     set user_id = v_uid
   where b.email = v_email and b.user_id is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.claim_my_bookings() from public, anon, authenticated;
grant execute on function public.claim_my_bookings() to authenticated;

-- UX helper for the /staff route guard. Security is enforced by RLS, not by this.
create or replace function public.current_user_is_staff()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select private.is_staff();
$$;

revoke all on function public.current_user_is_staff() from public, anon, authenticated;
grant execute on function public.current_user_is_staff() to authenticated;

-- -----------------------------------------------------------------------------
-- 5. Row-level security
-- -----------------------------------------------------------------------------
alter table public.staff          enable row level security;
alter table public.bikes          enable row level security;
alter table public.bookings       enable row level security;
alter table public.booking_events enable row level security;

-- staff: staff can see the team list; nobody writes via the API.
drop policy if exists staff_select_staff on public.staff;
create policy staff_select_staff on public.staff
  for select to authenticated
  using ((select private.is_staff()));

-- bikes: public catalogue hides sold bikes; staff see all and can add/edit.
drop policy if exists bikes_select_public on public.bikes;
create policy bikes_select_public on public.bikes
  for select to anon
  using (status <> 'sold');

drop policy if exists bikes_select_authenticated on public.bikes;
create policy bikes_select_authenticated on public.bikes
  for select to authenticated
  using (status <> 'sold' or (select private.is_staff()));

drop policy if exists bikes_insert_staff on public.bikes;
create policy bikes_insert_staff on public.bikes
  for insert to authenticated
  with check ((select private.is_staff()));

drop policy if exists bikes_update_staff on public.bikes;
create policy bikes_update_staff on public.bikes
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));
-- No DELETE policy: bikes are marked 'sold' instead (keeps booking references valid).

-- bookings: no anon policy at all. Customers read their own; staff read all
-- and update status / customer_note (column grants below limit the columns).
drop policy if exists bookings_select_own on public.bookings;
create policy bookings_select_own on public.bookings
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists bookings_select_staff on public.bookings;
create policy bookings_select_staff on public.bookings
  for select to authenticated
  using ((select private.is_staff()));

drop policy if exists bookings_update_staff on public.bookings;
create policy bookings_update_staff on public.bookings
  for update to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));
-- No INSERT policy (inserts only via create_booking, SECURITY DEFINER).
-- No DELETE policy (cancel instead; retention clean-up runs as postgres).

-- booking_events: same visibility as the parent booking; read-only.
drop policy if exists booking_events_select_own on public.booking_events;
create policy booking_events_select_own on public.booking_events
  for select to authenticated
  using (exists (
    select 1 from public.bookings b
    where b.id = booking_events.booking_id
      and b.user_id = (select auth.uid())
  ));

drop policy if exists booking_events_select_staff on public.booking_events;
create policy booking_events_select_staff on public.booking_events
  for select to authenticated
  using ((select private.is_staff()));

-- -----------------------------------------------------------------------------
-- 6. Table / column privileges (defence in depth on top of RLS).
--    Supabase's default privileges grant ALL on new public tables to anon and
--    authenticated; we revoke that and grant back only what is needed.
-- -----------------------------------------------------------------------------
revoke all on table public.staff, public.bikes, public.bookings, public.booking_events
  from public, anon, authenticated;
-- The identity sequence behind booking_events.id also gets Supabase's default
-- grants (USAGE/SELECT/UPDATE for anon/authenticated); nobody needs it via the API.
revoke all on sequence public.booking_events_id_seq from public, anon, authenticated;

grant select on table public.staff to authenticated;

grant select on table public.bikes to anon, authenticated;
grant insert, update on table public.bikes to authenticated;

-- tracking_token_hash is never readable through the API.
grant select (
  id, reference, user_id, name, email, phone, service, bike_id, bike_type,
  preferred_date, slot, message, consent_at, status, customer_note,
  created_at, updated_at
) on table public.bookings to authenticated;
grant update (status, customer_note) on table public.bookings to authenticated;

grant select on table public.booking_events to authenticated;

commit;
