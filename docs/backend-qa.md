# Backend QA: migrations and RLS (local run)

Date: 2026-12-05. Scope: `supabase/migrations/0001_init.sql`, `0002_seed_bikes.sql`, against the security model in `docs/backend-plan.md` sections 3–4 and test list 7.2.

## How it was run

- Throwaway PostgreSQL 18 cluster (`initdb -U postgres --auth=trust`, port 55432, `listen_addresses=localhost`), created in a temp scratch folder and stopped afterwards. No real Supabase project, no passwords.
- `supabase/tests/00_supabase_stub.sql` (**local test stub, never run on Supabase**) emulates what the SQL relies on:
  - the roles `anon`, `authenticated`, `service_role` and `authenticator`
  - a minimal `auth.users` (id, email, email_confirmed_at, aud, role)
  - `auth.uid()`, `auth.role()` and `auth.jwt()`, which read `request.jwt.claim.*` / `request.jwt.claims` the way Supabase does
  - the `extensions` schema with pgcrypto
  - Supabase-style grants on `public`, including default privileges that grant ALL on new tables, sequences and functions to the API roles. That makes the migration's REVOKEs meaningful.
- Order on a fresh database: stub → 0001 → 0002 → 0001 → 0002 → `rls_test.sql` (twice).

Commands (as `postgres`):
```bash
psql -X -v ON_ERROR_STOP=1 -d <db> -f supabase/tests/00_supabase_stub.sql   # local only!
psql -X -v ON_ERROR_STOP=1 -d <db> -f supabase/migrations/0001_init.sql
psql -X -v ON_ERROR_STOP=1 -d <db> -f supabase/migrations/0002_seed_bikes.sql
psql -X -v ON_ERROR_STOP=1 -d <db> -f supabase/tests/rls_test.sql
```
On the real project, skip the stub and run `rls_test.sql` with `psql "$SUPABASE_DB_URL" ...`. It creates its fixtures (auth users, a staff row and a temporary `qa` helper schema) inside one transaction that ends in `ROLLBACK`.

Note: the plan names the file `supabase/tests/rls.sql`; the file is `supabase/tests/rls_test.sql`.

## Results

| Step | Result |
|---|---|
| 0001 + 0002 on a fresh DB | OK |
| 0001 + 0002 run a second time (idempotency) | OK, only "already exists, skipping" notices. Seed rows are not duplicated and grants are identical after the re-run. |
| `rls_test.sql` | **ALL RLS TESTS PASSED** (sections 0–7), and it can be run again with the same result |
| Mutation check (the tests can actually fail) | 7 deliberate breakages were applied to a copy of the DB, and each one made the suite fail at the expected assertion. The breakages: anon SELECT on bookings, a customer policy `using (true)`, the transition trigger disabled, `email` made updatable, sold bikes visible to anon, `is_staff()` granted to anon, and `is_staff()` ignoring `active`. |

What `rls_test.sql` asserts:

0. **Structure.** RLS is on for every `public` table. anon has no USAGE on `private`. `private.is_staff()` and `private.new_booking_reference()` cannot be executed by anon, and `new_booking_reference()` cannot be executed by authenticated either. `claim_my_bookings()` and `current_user_is_staff()` cannot be executed by anon. `is_staff()` takes no arguments, so it cannot be used to probe other users. `tracking_token_hash` cannot be selected by anon or authenticated. Neither API role has DELETE on any public table or has the `booking_events` identity sequence.
1. **anon direct access.** SELECT, INSERT, UPDATE and DELETE on `bookings`, `booking_events` and `staff` all fail with 42501, as do insert/update/delete on `bikes` and `nextval` on the sequence. anon can read the 5 seeded bikes.
2. **`create_booking` as anon:**
   - A valid call returns exactly `{reference, token}`, with reference `^SH-[A-HJ-NP-Z2-9]{6}$` and a 64-hex token. A test ride with an available bike and an empty phone also works.
   - Every documented error returns its exact message and SQLSTATE:
     - 22023: `invalid:name` (too short or too long), `invalid:email` (no @, a space, over 254 chars), `invalid:phone`, `invalid:service` (unknown or null), `invalid:bikeType`, `invalid:date:required`, `:past` (today and earlier), `:tooFar` (+61), `:closed` (Sunday, Monday), `invalid:slot`, `invalid:slot:saturday`, `invalid:message:short` (including padded with whitespace), `:long` (1001 characters), `invalid:consent` (false or null), and `invalid:bike` (bike with a service other than test ride, the reserved `canal`, an unknown bike)
     - P0001: `rate_limited`, on the 4th booking for one email within 24 h. Case and whitespace variants count as the same email, and other emails are unaffected.
3. **`get_booking_by_token`:**
   - Returns exactly the 11 documented keys and none of `name`, `email`, `phone`, `message`, or the user or booking id.
   - Returns `null` for a wrong token, an upper-case token, a malformed or null token, and a token with injection text appended.
   - A new booking is `received`, is unlinked, has its email lower-cased, has one creation event (actor null), stores an empty phone as null, and stores the hash as `sha256(token)`.
4. **Customers.**
   - A booking made while signed in with your own confirmed email is linked immediately. One made with someone else's email is not.
   - A user whose email is not confirmed gets 0 from `claim_my_bookings` and sees nothing.
   - `claim_my_bookings` links only bookings with the same email that have no user yet. Calling it a second time returns 0. A different user claims their own bookings.
   - Customers see only their own bookings and only the events of their own bookings.
   - `select *` and `select tracking_token_hash` fail with 42501.
   - Updating status or note affects 0 rows. Updating email or user_id, and DELETE, fail with 42501. Customers cannot insert or delete events.
   - Customers see no `staff` rows and cannot write to `staff`. An insert into `bikes` fails with an RLS violation, a bike update affects 0 rows, and a bike delete fails with 42501.
   - `current_user_is_staff()` and `private.is_staff()` both return false.
5. **Staff.**
   - Staff see all bookings, all events and the staff list. They still cannot read the token hash.
   - The full path received → confirmed → in_progress → ready → collected works, and received → cancelled works.
   - Illegal transitions fail with `invalid_transition:<from>-><to>` (22023): received→ready, received→collected, confirmed→received, collected→cancelled, collected→received and cancelled→confirmed.
   - A note-only edit works. A note over 500 characters fails with 23514.
   - Updating email, name, user_id, the token hash or the reference fails with 42501. Deleting bookings or events, editing or inserting events, and updating `staff` are all denied.
   - The event log shows every step, with `actor` set to the staff id and the notes recorded. The tracking RPC reflects the new status, note and history.
   - Bikes: staff can mark a bike sold, edit a bike and add one, and they see sold bikes. An invalid condition fails with 23514 and a delete fails with 42501. anon and customers no longer see the sold bike.
6. **Deactivated staff** (`active = false`) immediately lose staff status, all visibility and all update rights.
7. **Global ceiling.** With 30 bookings in the last hour, `create_booking` raises `busy` (P0001).

## Bugs found and fixed

1. **`booking_events` identity sequence kept Supabase's default grants** (`0001_init.sql`, section 6). `revoke all on table ...` does not cover the implicit sequence `public.booking_events_id_seq`, which Supabase's default privileges give to anon and authenticated (USAGE, SELECT, UPDATE). So anon could call `nextval` or `setval` on it through SQL. The harm is low: id gaps, or with `setval` possibly a broken insert if the sequence is wound back to collide with existing ids, which would make every booking insert fail. **Fix:** added `revoke all on sequence public.booking_events_id_seq from public, anon, authenticated;` right after the table revokes. The change is re-runnable, and the test covers it in sections 0, 1 and 4.

No other defects were found. Both files ran unchanged otherwise.

## What the local stub cannot prove: re-check on the real Supabase project

- **Role attributes of `postgres`.** Locally, `postgres` is a superuser. On Supabase it is not, so ownership-based behaviour matters there. The SECURITY DEFINER functions write to tables they own, so they should still bypass RLS, but run `rls_test.sql` against the real DB to confirm. Also confirm the migration can create FKs to `auth.users` (it needs REFERENCES, which Supabase grants to `postgres`).
- **Real `auth.users` and `auth.uid()`.** The real table has many more columns and triggers, and `email` is `varchar(255)`. Confirm that the fixture insert in `rls_test.sql` (id, email, email_confirmed_at, aud, role) succeeds there. It is rolled back.
- **Supabase's actual default privileges** (including those for `supabase_admin` and any `graphql_public` / pg_graphql exposure). The stub only approximates them. After migrating, run `\dp public.*` and compare it with the matrix in backend-plan 3.2. Also run Dashboard → Advisors → Security and Performance.
- **Data API exposure.** That `private` is not an exposed schema is a dashboard setting, which a local cluster cannot see. Check that `POST /rest/v1/rpc/is_staff` returns 404.
- **The PostgREST layer:**
  - HTTP status codes (22023 and P0001 → 400, 42501 → 401/403)
  - that `error.message` is exactly the raised text
  - `select=*` behaviour with column grants
  - the anon-key and JWT role switching

  These belong to the e2e tests (backend-plan 7.3).
- **Concurrency.** The per-email advisory lock was not exercised by parallel sessions, and the global `busy` count is not locked, so it is approximate by design.
- **Time zone edge cases.** Dates are computed from today in Europe/London. Behaviour right around midnight, or across a DST change, was not tested.
- **Postgres version.** The tests ran on PG 18. Supabase runs 15 or 17. Every function used (`sha256`, `gen_random_uuid`, `hashtextextended`) exists from PG 13 on, but the real run is the proof.
- **Auth settings** (email confirmation, password length, redirect URLs, email limits). These are dashboard configuration, not SQL.

## Live project check (5 Dec 2026)

Run against the real Supabase project after both migrations:

- `supabase/tests/rls_test.sql` (psql `\set` / `\echo` lines commented out) passed in the SQL editor: a marker `select` after the final `rollback` returned its row, which only happens if no assertion raised. Afterwards bookings, booking_events, auth.users and staff were all 0 and the `qa` schema was gone, so the rollback left nothing behind.
- Data API with the publishable key: `POST /rpc/is_staff` → 404 (the `private` schema is not exposed); `GET /bookings` → 401 permission denied; `GET /bikes` → 200 with the 5 seeded bikes; `POST /rpc/current_user_is_staff` as anon → 401; `get_booking_by_token` with an unknown token → `null`.
- Security Advisor: 0 errors. The 5 warnings say that `create_booking`, `get_booking_by_token` and `claim_my_bookings` are SECURITY DEFINER functions callable by `anon` / `authenticated`. That is intended: they are the public API, and each validates its input, applies the rate limits or needs a signed-in user, and returns only the caller's own data.
- Auth: sign-ups off (staff accounts are added in the dashboard), anonymous sign-ins off, email confirmation on, minimum password length 10, Site URL and redirect URLs set to the GitHub Pages site and `http://localhost:4340`.
