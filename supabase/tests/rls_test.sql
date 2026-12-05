-- =============================================================================
-- Spokehouse RLS / privilege / RPC tests (QA).
--
-- Plain SQL, run with psql as `postgres` AFTER the migrations:
--   psql "<db url>" -X -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Everything runs in ONE transaction that ends in ROLLBACK, so it leaves no data
-- (the helper schema `qa` is rolled back too). Any failed assertion raises an
-- exception starting with 'FAIL:' and, with ON_ERROR_STOP, aborts the run.
--
-- Roles are switched with `set local role` + `set local request.jwt.claims`,
-- which is what auth.uid() reads (on Supabase and in the local stub).
-- Dates are computed from today in Europe/London, never hard-coded.
-- =============================================================================

\set ON_ERROR_STOP 1
begin;

-- -----------------------------------------------------------------------------
-- Helpers (schema qa, created inside the transaction, rolled back at the end).
-- All SECURITY INVOKER: they run with the privileges of the current role.
-- -----------------------------------------------------------------------------
create schema qa;
grant usage on schema qa to anon, authenticated;

create function qa.check(p_ok boolean, p_msg text) returns void
language plpgsql as $$
begin
  if p_ok is distinct from true then
    raise exception 'FAIL: %', p_msg;
  end if;
end $$;

-- Run p_sql and expect it to fail. p_msg: exact error message (null = any);
-- p_state: SQLSTATE (null = any).
create function qa.expect_error(p_sql text, p_msg text, p_state text default null) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if p_msg is not null and sqlerrm <> p_msg then
      raise exception 'FAIL: expected error "%" but got "%" (%) for: %', p_msg, sqlerrm, sqlstate, p_sql;
    end if;
    if p_state is not null and sqlstate <> p_state then
      raise exception 'FAIL: expected SQLSTATE % but got % ("%") for: %', p_state, sqlstate, sqlerrm, p_sql;
    end if;
    return;
  end;
  raise exception 'FAIL: expected an error (%) but this succeeded: %', coalesce(p_msg, p_state, 'any'), p_sql;
end $$;

-- Run a DML statement and return how many rows it touched.
create function qa.rows(p_sql text) returns bigint
language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

create function qa.d(p_key text) returns date
language sql stable as $$ select current_setting('qa.' || p_key)::date $$;

create function qa.s(p_key text) returns text
language sql stable as $$ select current_setting('qa.' || p_key) $$;

create function qa.put(p_key text, p_val text) returns void
language sql as $$ select set_config('qa.' || p_key, p_val, true) $$;

-- create_booking with sensible defaults (next Tuesday morning, valid fields).
create function qa.book(
  p_email   text,
  p_date    date    default null,
  p_slot    text    default 'morning',
  p_service text    default 'basic-service',
  p_name    text    default 'Test Customer',
  p_message text    default 'Please check the brakes.',
  p_phone   text    default '020 7946 0000',
  p_bike_type text  default 'town',
  p_consent boolean default true,
  p_bike_id text    default null
) returns jsonb
language sql as $$
  select public.create_booking(p_name, p_email, p_phone, p_service, p_bike_type,
                               coalesce(p_date, qa.d('tue')), p_slot, p_message,
                               p_consent, p_bike_id)
$$;

grant execute on all functions in schema qa to anon, authenticated;

-- Dates (Europe/London): next Tue/Wed/Sat/Sun/Mon strictly after today.
create function qa.next_dow(p_isodow int) returns date
language sql stable as $$
  select d from generate_series(
           (now() at time zone 'Europe/London')::date + 1,
           (now() at time zone 'Europe/London')::date + 7, interval '1 day') g(t),
       lateral (select g.t::date as d) x
  where extract(isodow from d) = p_isodow
$$;

do $$
begin
  perform qa.put('today', ((now() at time zone 'Europe/London')::date)::text);
  perform qa.put('tue',   qa.next_dow(2)::text);
  perform qa.put('wed',   qa.next_dow(3)::text);
  perform qa.put('sat',   qa.next_dow(6)::text);
  perform qa.put('sun',   qa.next_dow(7)::text);
  perform qa.put('mon',   qa.next_dow(1)::text);
end $$;

-- -----------------------------------------------------------------------------
-- Fixtures (as postgres)
-- c1 cust@ confirmed, c2 other@ confirmed, c3 unconf@ NOT confirmed,
-- a1 active staff.
-- -----------------------------------------------------------------------------
insert into auth.users (id, email, email_confirmed_at, aud, role) values
  ('00000000-0000-0000-0000-0000000000c1', 'cust@example.com',   now(), 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c2', 'other@example.com',  now(), 'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000c3', 'unconf@example.com', null,  'authenticated', 'authenticated'),
  ('00000000-0000-0000-0000-0000000000a1', 'mech@example.com',   now(), 'authenticated', 'authenticated');
insert into public.staff (user_id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Test Mechanic');

-- =============================================================================
-- 0. Structural checks (as postgres)
-- =============================================================================
do $$
begin
  perform qa.check(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
    'a public table has RLS disabled');

  perform qa.check(not has_function_privilege('anon', 'private.is_staff()', 'execute'),
    'anon can execute private.is_staff()');
  perform qa.check(not has_schema_privilege('anon', 'private', 'usage'),
    'anon has usage on schema private');
  perform qa.check(not has_function_privilege('anon', 'private.new_booking_reference()', 'execute'),
    'anon can execute private.new_booking_reference()');
  perform qa.check(not has_function_privilege('authenticated', 'private.new_booking_reference()', 'execute'),
    'authenticated can execute private.new_booking_reference()');
  perform qa.check(not has_function_privilege('anon', 'public.claim_my_bookings()', 'execute'),
    'anon can execute claim_my_bookings()');
  perform qa.check(not has_function_privilege('anon', 'public.current_user_is_staff()', 'execute'),
    'anon can execute current_user_is_staff()');
  -- is_staff() takes no argument, so it can only ever answer about the caller.
  perform qa.check((select pronargs from pg_proc where oid = 'private.is_staff()'::regprocedure) = 0,
    'private.is_staff() takes arguments (could probe other users)');

  perform qa.check(not has_column_privilege('anon', 'public.bookings', 'tracking_token_hash', 'select'),
    'anon can select tracking_token_hash');
  perform qa.check(not has_column_privilege('authenticated', 'public.bookings', 'tracking_token_hash', 'select'),
    'authenticated can select tracking_token_hash');
  perform qa.check(not has_sequence_privilege('anon', 'public.booking_events_id_seq', 'usage'),
    'anon has usage on booking_events_id_seq');
  perform qa.check(not has_sequence_privilege('authenticated', 'public.booking_events_id_seq', 'usage,update'),
    'authenticated has usage/update on booking_events_id_seq');

  -- No delete privilege for API roles anywhere in public.
  perform qa.check(not exists (
    select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace,
         unnest(array['anon', 'authenticated']) r(role)
    where n.nspname = 'public' and c.relkind = 'r'
      and has_table_privilege(r.role, c.oid, 'delete')),
    'anon/authenticated have DELETE on a public table');
  raise notice 'PASS 0 structure';
end $$;

-- =============================================================================
-- 1. anon: no direct table access to bookings / booking_events / staff
-- =============================================================================
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';

do $$
begin
  perform qa.expect_error('select 1 from public.bookings', null, '42501');
  perform qa.expect_error('select reference from public.bookings', null, '42501');
  perform qa.expect_error('select tracking_token_hash from public.bookings', null, '42501');
  perform qa.expect_error('select 1 from public.booking_events', null, '42501');
  perform qa.expect_error('select 1 from public.staff', null, '42501');

  perform qa.expect_error($q$insert into public.bookings (reference, tracking_token_hash, name, email, service,
      bike_type, preferred_date, slot, message, consent_at)
      values ('SH-AAAAAA', '\x00', 'Eve', 'eve@example.com', 'other', 'town', current_date + 3,
              'morning', 'xxxxxxxxxxxx', now())$q$, null, '42501');
  perform qa.expect_error($q$update public.bookings set status = 'confirmed'$q$, null, '42501');
  perform qa.expect_error('delete from public.bookings', null, '42501');

  perform qa.expect_error($q$insert into public.booking_events (booking_id, to_status)
      values (gen_random_uuid(), 'received')$q$, null, '42501');
  perform qa.expect_error($q$update public.booking_events set note = 'x'$q$, null, '42501');
  perform qa.expect_error('delete from public.booking_events', null, '42501');

  perform qa.expect_error($q$insert into public.staff (user_id, display_name)
      values ('00000000-0000-0000-0000-0000000000c1', 'Evil')$q$, null, '42501');
  perform qa.expect_error($q$update public.staff set active = true$q$, null, '42501');
  perform qa.expect_error('delete from public.staff', null, '42501');

  perform qa.expect_error($q$insert into public.bikes (id, name, type, year, frame_size, wheel_size,
      gears, brakes, weight_kg, condition, price_pounds, description, illustration_style)
      values ('evil', 'Evil', 'Road', 2020, 'M', '700c', '1', 'rim', 9, 'good', 1, 'x', 'road')$q$, null, '42501');
  perform qa.expect_error($q$update public.bikes set price_pounds = 1$q$, null, '42501');
  perform qa.expect_error('delete from public.bikes', null, '42501');

  perform qa.expect_error($q$select nextval('public.booking_events_id_seq')$q$, null, '42501');

  -- anon can read the public catalogue
  perform qa.check((select count(*) from public.bikes) = 5, 'anon should see the 5 seeded bikes');

  -- helper / account functions are not callable by anon
  perform qa.expect_error('select private.is_staff()', null, '42501');
  perform qa.expect_error('select public.current_user_is_staff()', null, '42501');
  perform qa.expect_error('select public.claim_my_bookings()', null, '42501');
  perform qa.expect_error('select private.new_booking_reference()', null, '42501');
  raise notice 'PASS 1 anon table access';
end $$;

-- =============================================================================
-- 2. anon: create_booking happy path + validation errors + rate limit
-- =============================================================================
do $$
declare r jsonb;
begin
  -- B1: anonymous booking for cust@ (claimed later by c1)
  r := qa.book('Cust@Example.com');
  perform qa.check(r->>'reference' ~ '^SH-[A-HJ-NP-Z2-9]{6}$', 'bad reference format: ' || r::text);
  perform qa.check(r->>'token' ~ '^[0-9a-f]{64}$', 'bad token format: ' || r::text);
  perform qa.check((select count(*) from jsonb_object_keys(r)) = 2, 'create_booking returns extra keys: ' || r::text);
  perform qa.put('b1_ref', r->>'reference');
  perform qa.put('b1_tok', r->>'token');

  -- B4: anonymous booking for other@
  r := qa.book('other@example.com', p_date => qa.d('sat'), p_slot => 'morning');
  perform qa.put('b4_ref', r->>'reference');
  perform qa.put('b4_tok', r->>'token');

  -- unconfirmed user's address
  r := qa.book('unconf@example.com');
  perform qa.put('bu_ref', r->>'reference');

  -- test ride with an available bike, no phone (optional)
  r := qa.book('rider@example.com', p_service => 'test-ride', p_bike_id => 'foundry', p_phone => '');
  perform qa.put('bt_ref', r->>'reference');

  -- Validation errors (exact messages from backend-plan.md 4.1, SQLSTATE 22023)
  perform qa.expect_error($q$select qa.book('v@example.com', p_name => 'A')$q$,                 'invalid:name', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_name => repeat('a', 81))$q$,     'invalid:name', '22023');
  perform qa.expect_error($q$select qa.book('not-an-email')$q$,                                'invalid:email', '22023');
  perform qa.expect_error($q$select qa.book('a b@example.com')$q$,                             'invalid:email', '22023');
  perform qa.expect_error($q$select qa.book(repeat('a', 250) || '@x.com')$q$,                  'invalid:email', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_phone => 'abc')$q$,             'invalid:phone', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_service => 'teleport')$q$,      'invalid:service', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_service => null)$q$,            'invalid:service', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_bike_type => 'unicycle')$q$,    'invalid:bikeType', '22023');
  perform qa.expect_error($q$select public.create_booking('Val', 'v@example.com', null, 'other', 'town',
                              null, 'morning', 'Long enough text', true)$q$,                    'invalid:date:required', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_date => qa.d('today'))$q$,      'invalid:date:past', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_date => qa.d('today') - 3)$q$,  'invalid:date:past', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_date => qa.d('today') + 61)$q$, 'invalid:date:tooFar', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_date => qa.d('sun'))$q$,        'invalid:date:closed', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_date => qa.d('mon'))$q$,        'invalid:date:closed', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_slot => 'evening')$q$,          'invalid:slot', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_date => qa.d('sat'), p_slot => 'afternoon')$q$,
                                                                                                'invalid:slot:saturday', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_message => '123456789')$q$,     'invalid:message:short', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_message => '   12345   ')$q$,   'invalid:message:short', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_message => repeat('x', 1001))$q$, 'invalid:message:long', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_consent => false)$q$,           'invalid:consent', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_consent => null)$q$,            'invalid:consent', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_bike_id => 'foundry')$q$,       'invalid:bike', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_service => 'test-ride', p_bike_id => 'canal')$q$,
                                                                                                'invalid:bike', '22023');
  perform qa.expect_error($q$select qa.book('v@example.com', p_service => 'test-ride', p_bike_id => 'nope')$q$,
                                                                                                'invalid:bike', '22023');

  -- Rate limit: 3 per email per 24 h, case-insensitive; the 4th fails.
  perform qa.book('rate@example.com');
  perform qa.book('RATE@example.com', p_date => qa.d('wed'));
  perform qa.book('  Rate@Example.COM ', p_date => qa.d('sat'));
  perform qa.expect_error($q$select qa.book('rate@example.com')$q$, 'rate_limited', 'P0001');
  -- other addresses are unaffected
  perform qa.book('rate2@example.com');
  raise notice 'PASS 2 create_booking validation + rate limit';
end $$;

-- =============================================================================
-- 3. get_booking_by_token (anon)
-- =============================================================================
do $$
declare r jsonb;
begin
  r := public.get_booking_by_token(qa.s('b1_tok'));
  perform qa.check(r is not null, 'get_booking_by_token returned null for a valid token');
  perform qa.check(
    (select array_agg(k order by k) from jsonb_object_keys(r) k) =
    array['bikeId','bikeType','createdAt','customerNote','history','preferredDate',
          'reference','service','slot','status','updatedAt'],
    'unexpected keys from get_booking_by_token: ' || r::text);
  perform qa.check(not (r ?| array['name','email','phone','message','user_id','userId','id','tracking_token_hash']),
    'get_booking_by_token leaks personal fields');
  perform qa.check(r->>'reference' = qa.s('b1_ref'), 'wrong booking returned');
  perform qa.check(r->>'status' = 'received', 'new booking status should be received');
  perform qa.check(jsonb_array_length(r->'history') = 1, 'new booking should have exactly one history entry');

  perform qa.check(public.get_booking_by_token(repeat('0', 64)) is null, 'wrong token should return null');
  perform qa.check(public.get_booking_by_token(upper(qa.s('b1_tok'))) is null
                   or qa.s('b1_tok') !~ '[a-f]', 'upper-case token should return null');
  perform qa.check(public.get_booking_by_token('abc') is null, 'malformed token should return null');
  perform qa.check(public.get_booking_by_token(null) is null, 'null token should return null');
  perform qa.check(public.get_booking_by_token(qa.s('b1_tok') || ''' or true --') is null, 'injection-ish token should return null');
  raise notice 'PASS 3 get_booking_by_token';
end $$;

reset role;

-- As postgres: new bookings are 'received', unlinked, with one creation event.
do $$
begin
  perform qa.check((select status from public.bookings where reference = qa.s('b1_ref')) = 'received',
    'B1 status not received');
  perform qa.check((select user_id from public.bookings where reference = qa.s('b1_ref')) is null,
    'anonymous booking should not be linked');
  perform qa.check((select email from public.bookings where reference = qa.s('b1_ref')) = 'cust@example.com',
    'email not lower-cased');
  perform qa.check((select count(*) from public.booking_events e join public.bookings b on b.id = e.booking_id
                    where b.reference = qa.s('b1_ref') and e.from_status is null and e.to_status = 'received'
                      and e.actor is null) = 1,
    'B1 should have exactly one creation event');
  perform qa.check((select phone from public.bookings where reference = qa.s('bt_ref')) is null,
    'empty phone should be stored as null');
  perform qa.check((select tracking_token_hash from public.bookings where reference = qa.s('b1_ref'))
                   = sha256(convert_to(qa.s('b1_tok'), 'UTF8')), 'stored hash != sha256(token)');
  raise notice 'PASS 3b stored booking';
end $$;

-- =============================================================================
-- 4. Signed-in customers
-- =============================================================================
-- c1 books with their own confirmed email -> linked immediately (B2);
-- c1 books with somebody else's email -> not linked (B3).
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"cust@example.com"}';
do $$
declare r jsonb;
begin
  r := qa.book('cust@example.com', p_date => qa.d('wed'));
  perform qa.put('b2_ref', r->>'reference');
  r := qa.book('other@example.com', p_date => qa.d('wed'));
  perform qa.put('b3_ref', r->>'reference');
end $$;
reset role;

do $$
begin
  perform qa.check((select user_id from public.bookings where reference = qa.s('b2_ref'))
                   = '00000000-0000-0000-0000-0000000000c1', 'B2 should be linked to c1 at creation');
  perform qa.check((select user_id from public.bookings where reference = qa.s('b3_ref')) is null,
    'B3 (other email) must not be linked to c1');
end $$;

-- c3 (unconfirmed email): booking not linked, claim returns 0, sees nothing.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c3","role":"authenticated","email":"unconf@example.com"}';
do $$
declare r jsonb;
begin
  r := qa.book('unconf@example.com', p_date => qa.d('wed'));
  perform qa.check(public.claim_my_bookings() = 0, 'unconfirmed user must not claim bookings');
  perform qa.check((select count(*) from public.bookings) = 0, 'unconfirmed user should see no bookings');
  perform qa.check(public.current_user_is_staff() = false, 'c3 is not staff');
  raise notice 'PASS 4a unconfirmed customer';
end $$;
reset role;

-- c1
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated","email":"cust@example.com"}';
do $$
declare n bigint;
begin
  perform qa.check((select count(*) from public.bookings) = 1, 'c1 should see only B2 before claiming');
  perform qa.check(public.claim_my_bookings() = 1, 'c1 should claim exactly B1');
  perform qa.check(public.claim_my_bookings() = 0, 'claim_my_bookings should be idempotent');
  perform qa.check((select count(*) from public.bookings) = 2, 'c1 should see B1 + B2');
  perform qa.check((select bool_and(user_id = auth.uid()) from public.bookings), 'c1 sees a foreign booking');
  perform qa.check(not exists (select 1 from public.bookings where reference in (qa.s('b3_ref'), qa.s('b4_ref'))),
    'c1 sees other customers'' bookings');
  perform qa.check((select count(*) from public.booking_events) = 2, 'c1 should see 2 events (own bookings)');

  -- column privileges
  perform qa.expect_error('select tracking_token_hash from public.bookings', null, '42501');
  perform qa.expect_error('select * from public.bookings', null, '42501');

  -- cannot change bookings (status/note are granted, but RLS filters every row)
  n := qa.rows($q$update public.bookings set status = 'cancelled'$q$);
  perform qa.check(n = 0, 'customer updated booking status');
  n := qa.rows($q$update public.bookings set customer_note = 'hi'$q$);
  perform qa.check(n = 0, 'customer updated customer_note');
  perform qa.expect_error($q$update public.bookings set email = 'x@example.com'$q$, null, '42501');
  perform qa.expect_error($q$update public.bookings set user_id = null$q$, null, '42501');
  perform qa.expect_error('delete from public.bookings', null, '42501');
  perform qa.expect_error($q$insert into public.booking_events (booking_id, to_status)
      select id, 'collected' from public.bookings limit 1$q$, null, '42501');
  perform qa.expect_error('delete from public.booking_events', null, '42501');

  -- staff table: readable grant but RLS hides all rows; no writes
  perform qa.check((select count(*) from public.staff) = 0, 'customer can read staff');
  perform qa.expect_error($q$insert into public.staff (user_id, display_name)
      values ('00000000-0000-0000-0000-0000000000c1', 'Me')$q$, null, '42501');
  perform qa.expect_error($q$update public.staff set active = true$q$, null, '42501');

  -- bikes: no insert (RLS), no update (RLS hides rows), no delete (no grant)
  perform qa.expect_error($q$insert into public.bikes (id, name, type, year, frame_size, wheel_size,
      gears, brakes, weight_kg, condition, price_pounds, description, illustration_style)
      values ('evil', 'Evil', 'Road', 2020, 'M', '700c', '1', 'rim', 9, 'good', 1, 'x', 'road')$q$,
      'new row violates row-level security policy for table "bikes"', '42501');
  n := qa.rows($q$update public.bikes set price_pounds = 1$q$);
  perform qa.check(n = 0, 'customer updated bikes');
  perform qa.expect_error('delete from public.bikes', null, '42501');

  perform qa.check(public.current_user_is_staff() = false, 'c1 is not staff');
  -- is_staff() is callable by authenticated (needed by policies) but only
  -- ever answers about the caller.
  perform qa.check(private.is_staff() = false, 'private.is_staff() true for a customer');
  perform qa.expect_error($q$select nextval('public.booking_events_id_seq')$q$, null, '42501');
  raise notice 'PASS 4b customer c1';
end $$;
reset role;

-- c2 claims B3 (booked by c1 with other@) and B4
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated","email":"other@example.com"}';
do $$
begin
  perform qa.check(public.claim_my_bookings() = 2, 'c2 should claim B3 + B4');
  perform qa.check((select count(*) from public.bookings) = 2, 'c2 should see 2 bookings');
  perform qa.check(not exists (select 1 from public.bookings where reference in (qa.s('b1_ref'), qa.s('b2_ref'))),
    'c2 sees c1''s bookings');
  perform qa.check(not exists (select 1 from public.booking_events e
                               where e.booking_id not in (select id from public.bookings)),
    'c2 sees events of foreign bookings');
  raise notice 'PASS 4c customer c2 + claim';
end $$;
reset role;

do $$
begin
  perform qa.check((select user_id from public.bookings where reference = qa.s('b1_ref'))
                   = '00000000-0000-0000-0000-0000000000c1', 'B1 should now belong to c1');
  perform qa.check((select count(*) from public.bookings where email = 'unconf@example.com' and user_id is not null) = 0,
    'unconfirmed email bookings got linked');
  perform qa.check((select count(*) from public.bookings where email like 'rate%' and user_id is not null) = 0,
    'unrelated bookings got linked');
  perform qa.put('total_bookings', (select count(*) from public.bookings)::text);
  perform qa.put('total_events',   (select count(*) from public.booking_events)::text);
end $$;

-- =============================================================================
-- 5. Staff
-- =============================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","email":"mech@example.com"}';
do $$
declare n bigint;
begin
  perform qa.check(public.current_user_is_staff() = true, 'a1 should be staff');
  perform qa.check((select count(*) from public.bookings) = qa.s('total_bookings')::bigint, 'staff should see all bookings');
  perform qa.check((select count(*) from public.booking_events) = qa.s('total_events')::bigint, 'staff should see all events');
  perform qa.check((select count(*) from public.staff) = 1, 'staff should see the staff list');
  perform qa.expect_error('select tracking_token_hash from public.bookings', null, '42501');

  -- Illegal transitions
  perform qa.expect_error(format($q$update public.bookings set status = 'ready' where reference = %L$q$, qa.s('b1_ref')),
    'invalid_transition:received->ready', '22023');
  perform qa.expect_error(format($q$update public.bookings set status = 'collected' where reference = %L$q$, qa.s('b1_ref')),
    'invalid_transition:received->collected', '22023');
  perform qa.expect_error(format($q$update public.bookings set status = 'bogus' where reference = %L$q$, qa.s('b1_ref')),
    null, null);

  -- Legal path received -> confirmed (+note) -> in_progress -> ready -> collected
  n := qa.rows(format($q$update public.bookings set status = 'confirmed', customer_note = 'See you Tuesday'
                         where reference = %L$q$, qa.s('b1_ref')));
  perform qa.check(n = 1, 'staff could not confirm B1');
  perform qa.expect_error(format($q$update public.bookings set status = 'received' where reference = %L$q$, qa.s('b1_ref')),
    'invalid_transition:confirmed->received', '22023');
  n := qa.rows(format($q$update public.bookings set status = 'in_progress' where reference = %L$q$, qa.s('b1_ref')));
  perform qa.check(n = 1, 'confirmed -> in_progress failed');
  -- note-only edit
  n := qa.rows(format($q$update public.bookings set customer_note = 'New chain fitted' where reference = %L$q$, qa.s('b1_ref')));
  perform qa.check(n = 1, 'note edit failed');
  n := qa.rows(format($q$update public.bookings set status = 'ready' where reference = %L$q$, qa.s('b1_ref')));
  perform qa.check(n = 1, 'in_progress -> ready failed');
  n := qa.rows(format($q$update public.bookings set status = 'collected' where reference = %L$q$, qa.s('b1_ref')));
  perform qa.check(n = 1, 'ready -> collected failed');
  perform qa.expect_error(format($q$update public.bookings set status = 'cancelled' where reference = %L$q$, qa.s('b1_ref')),
    'invalid_transition:collected->cancelled', '22023');
  perform qa.expect_error(format($q$update public.bookings set status = 'received' where reference = %L$q$, qa.s('b1_ref')),
    'invalid_transition:collected->received', '22023');

  -- cancel from received; cancelled is final
  n := qa.rows(format($q$update public.bookings set status = 'cancelled' where reference = %L$q$, qa.s('b4_ref')));
  perform qa.check(n = 1, 'received -> cancelled failed');
  perform qa.expect_error(format($q$update public.bookings set status = 'confirmed' where reference = %L$q$, qa.s('b4_ref')),
    'invalid_transition:cancelled->confirmed', '22023');

  -- note length limit
  perform qa.expect_error(format($q$update public.bookings set customer_note = repeat('x', 501) where reference = %L$q$, qa.s('b2_ref')),
    null, '23514');

  -- columns staff may not change
  perform qa.expect_error($q$update public.bookings set email = 'x@example.com'$q$, null, '42501');
  perform qa.expect_error($q$update public.bookings set name = 'X'$q$, null, '42501');
  perform qa.expect_error($q$update public.bookings set user_id = null$q$, null, '42501');
  perform qa.expect_error($q$update public.bookings set tracking_token_hash = '\x00'$q$, null, '42501');
  perform qa.expect_error($q$update public.bookings set reference = 'SH-AAAAAA'$q$, null, '42501');
  perform qa.expect_error('delete from public.bookings', null, '42501');
  perform qa.expect_error('delete from public.booking_events', null, '42501');
  perform qa.expect_error($q$update public.booking_events set note = 'rewritten'$q$, null, '42501');
  perform qa.expect_error($q$insert into public.booking_events (booking_id, to_status)
      select id, 'collected' from public.bookings limit 1$q$, null, '42501');
  perform qa.expect_error($q$update public.staff set active = false$q$, null, '42501');

  -- bikes: mark sold, edit, add; no delete
  n := qa.rows($q$update public.bikes set status = 'sold' where id = 'sprocket'$q$);
  perform qa.check(n = 1, 'staff could not mark bike sold');
  n := qa.rows($q$update public.bikes set price_pounds = 799, description = 'Price drop' where id = 'ridgeway'$q$);
  perform qa.check(n = 1, 'staff could not edit bike');
  insert into public.bikes (id, name, type, year, frame_size, wheel_size, gears, brakes, weight_kg,
                            condition, price_pounds, description, illustration_style, sort_order)
  values ('qa-bike', 'QA Bike', 'Town bike', 2015, 'M', '700c', '3-speed', 'Rim', 14.0,
          'good', 200, 'Test row', 'town', 60);
  perform qa.check((select count(*) from public.bikes) = 6, 'staff should see all 6 bikes incl. sold');
  perform qa.expect_error($q$update public.bikes set condition = 'mint' where id = 'ridgeway'$q$, null, '23514');
  perform qa.expect_error('delete from public.bikes', null, '42501');
  raise notice 'PASS 5 staff';
end $$;
reset role;

-- As postgres: events logged with actor = staff, notes recorded.
do $$
declare v_id uuid := (select id from public.bookings where reference = qa.s('b1_ref'));
begin
  perform qa.check(
    (select array_agg(coalesce(from_status, '-') || '>' || to_status order by e.id) from public.booking_events e where booking_id = v_id)
    = array['->received', 'received>confirmed', 'confirmed>in_progress', 'in_progress>in_progress',
            'in_progress>ready', 'ready>collected'],
    'unexpected B1 event history');
  perform qa.check((select count(*) from public.booking_events where booking_id = v_id and from_status is not null
                    and actor is distinct from '00000000-0000-0000-0000-0000000000a1') = 0,
    'staff events should have actor = staff id');
  perform qa.check((select array_agg(note order by id) from public.booking_events where booking_id = v_id and note is not null)
                   = array['See you Tuesday', 'New chain fitted'], 'notes not logged');
  perform qa.check((select updated_at from public.bikes where id = 'sprocket') >= (select created_at from public.bikes where id = 'sprocket'),
    'bikes.updated_at not maintained');
  raise notice 'PASS 5b event log';
end $$;

-- Tracking page reflects staff changes; anon / customers no longer see the sold bike.
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
declare r jsonb := public.get_booking_by_token(qa.s('b1_tok'));
begin
  perform qa.check(r->>'status' = 'collected', 'tracking status not updated');
  perform qa.check(r->>'customerNote' = 'New chain fitted', 'tracking note not updated');
  perform qa.check(jsonb_array_length(r->'history') = 6, 'tracking history length');
  perform qa.check(not exists (select 1 from public.bikes where status = 'sold'), 'anon sees sold bikes');
  perform qa.check((select count(*) from public.bikes) = 5, 'anon should see 5 non-sold bikes');
  raise notice 'PASS 5c tracking after staff update, sold hidden from anon';
end $$;
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}';
do $$
begin
  perform qa.check(not exists (select 1 from public.bikes where status = 'sold'), 'customer sees sold bikes');
end $$;
reset role;

-- =============================================================================
-- 6. Deactivated staff lose everything at once
-- =============================================================================
update public.staff set active = false where user_id = '00000000-0000-0000-0000-0000000000a1';

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}';
do $$
declare n bigint;
begin
  perform qa.check(public.current_user_is_staff() = false, 'deactivated staff still staff');
  perform qa.check((select count(*) from public.bookings) = 0, 'deactivated staff still sees bookings');
  perform qa.check((select count(*) from public.booking_events) = 0, 'deactivated staff still sees events');
  perform qa.check((select count(*) from public.staff) = 0, 'deactivated staff still sees staff');
  n := qa.rows($q$update public.bookings set customer_note = 'x'$q$);
  perform qa.check(n = 0, 'deactivated staff updated bookings');
  n := qa.rows($q$update public.bikes set price_pounds = 1$q$);
  perform qa.check(n = 0, 'deactivated staff updated bikes');
  raise notice 'PASS 6 deactivated staff';
end $$;
reset role;

-- =============================================================================
-- 7. Global ceiling: 30 bookings per rolling hour -> 'busy'
-- =============================================================================
insert into public.bookings (reference, tracking_token_hash, name, email, service, bike_type,
                             preferred_date, slot, message, consent_at)
select private.new_booking_reference(), sha256(convert_to(gen_random_uuid()::text, 'UTF8')),
       'Flood', 'flood' || g || '@example.com', 'other', 'town', qa.d('tue'), 'morning',
       'Flood test message', now()
from generate_series(1, greatest(0, 30 - (select count(*) from public.bookings
                                          where created_at > now() - interval '1 hour'))) g;

set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$
begin
  perform qa.expect_error($q$select qa.book('fresh@example.com')$q$, 'busy', 'P0001');
  raise notice 'PASS 7 global limit';
end $$;
reset role;

\echo 'ALL RLS TESTS PASSED'
rollback;
