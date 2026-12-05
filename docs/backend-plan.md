# Backend plan: Spokehouse on Supabase (phase 2)

Binding sources: `docs/brief.md` ("Backend (phase 2)") and `docs/plan.md`. This document covers the database, security, auth flows, frontend changes, tests and the manual setup steps. The SQL lives in `supabase/migrations/`:

- `0001_init.sql`: schemas, tables, functions, triggers, RLS policies, grants (one transaction).
- `0002_seed_bikes.sql`: the 5 refurbished bikes from plan.md section 2.5 (`on conflict do nothing`).

**Status of the SQL:** written against current Supabase/Postgres conventions but **not yet run** (no Postgres was available to the planner). First job for QA: run both files in a fresh project, then run them a second time to confirm they are re-runnable, then run the RLS tests in section 7.2.

---

## 1. Decisions at a glance

| Topic | Decision |
|---|---|
| Hosting | Supabase free plan, new project, region EU (London `eu-west-2` or Frankfurt), Data API on, exposed schema `public` only. |
| Client | `@supabase/supabase-js` v2 (MIT), loaded lazily (dynamic `import()`) so it stays out of the initial bundle. |
| Key in the frontend | The **publishable** key (`sb_publishable_...`), or the legacy `anon` JWT key if the project only shows that. Never the secret / `service_role` key. |
| Staff detection | A `public.staff` table checked by `private.is_staff()` (`security definer`, `set search_path = ''`). See 3.1. |
| Anonymous writes | None directly. Anon can only call `create_booking()` and `get_booking_by_token()`. No anon policy on `bookings` at all. |
| Services and prices | Stay in frontend constants (`src/app/data/services.ts`). The DB only stores the service **id**, whitelisted in a CHECK constraint and in `create_booking`. Reason: prices are marketing copy, change rarely, and a DB round-trip on every page would cost bundle size and speed for no gain. Downside: the id list exists in two places (see 9, "Keep in sync"). |
| Bikes | Move to the DB (staff must mark bikes available/reserved/sold). SVG colour stays in the frontend, keyed by `illustration_style`. `BIKES` constant stays as the offline fallback. |
| Customer profiles | **No `profiles` table.** Nothing about a customer is needed beyond `auth.users.email`; adding one would only add PII to protect. |
| Tracking token | 64 hex chars (244 random bits from `gen_random_uuid()` x2). Only its SHA-256 is stored (`tracking_token_hash`), so a DB dump or a staff screen never reveals working links. Shown to the customer once, in the confirmation and in the link. |
| Realtime | Not used. Staff queue has a "Refresh" button. |

---

## 2. Data model

Prefix-free names, all in `public` unless noted. Every table has RLS enabled.

### 2.1 `staff`
| column | type | notes |
|---|---|---|
| user_id | uuid PK | FK `auth.users(id)` on delete cascade |
| display_name | text | 1–80 chars |
| active | boolean | default true; set false to revoke access instantly without deleting the user |
| created_at | timestamptz | default now() |

### 2.2 `bikes`
| column | type | notes |
|---|---|---|
| id | text PK | `^[a-z0-9-]{1,40}$`, same ids as `BIKES` (`foundry`, `ridgeway`, `millrace`, `canal`, `sprocket`) |
| name, type | text | 1–80 / 1–60 chars |
| year | smallint | 1900–2100 |
| frame_size, wheel_size, gears, brakes | text | length-limited |
| weight_kg | numeric(4,1) | > 0 |
| condition | text | `very-good` / `good` / `used` |
| price_pounds | integer | whole pounds, 1–100000 |
| status | text | `available` / `reserved` / `sold` (**new**: `sold`; frontend `BikeStatus` gains `'sold'`) |
| description | text | ≤ 300 chars |
| illustration_style | text | `town` / `road` / `gravel` / `ebike` / `kids` |
| sort_order | smallint | display order |
| created_at, updated_at | timestamptz | `updated_at` maintained by trigger |

Index: `(status, sort_order)`.

### 2.3 `bookings`
| column | type | notes |
|---|---|---|
| id | uuid PK | `gen_random_uuid()` |
| reference | text unique | `SH-` + 6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no 0/O/1/I). Not a secret; quoted on the phone. |
| tracking_token_hash | bytea unique | `sha256(token)`. **Not granted to any API role.** |
| user_id | uuid null | FK `auth.users` on delete set null. Set when booked while signed in with the same confirmed email, or later by `claim_my_bookings()`. |
| name | text | 2–80 (trimmed) |
| email | text | lower-cased, ≤ 254 |
| phone | text null | `^\+?[0-9 ()-]{7,20}$` |
| service | text | one of the 8 service ids + `test-ride` + `other` |
| bike_id | text null | FK `bikes(id)`; only with `test-ride`, bike must be `available` at booking time |
| bike_type | text | `BIKE_TYPES` keys |
| preferred_date | date | validated in `create_booking` (see 4.1) |
| slot | text | `morning` / `afternoon` |
| message | text | 10–1000 (trimmed) |
| consent_at | timestamptz | when consent was given (the checkbox must be ticked) |
| status | text | `received` → `confirmed` → `in_progress` → `ready` → `collected`; `cancelled` from any non-final state |
| customer_note | text null | ≤ 500, written by staff, visible to the customer |
| created_at, updated_at | timestamptz | |

Indexes: `(email, created_at desc)` for the rate limit, `(created_at desc)` for the global limit, partial `(user_id)`, `(status, preferred_date)` for the staff queue, partial `(bike_id)`.

Status workflow is enforced by trigger `bookings_check_transition` (SQLSTATE 22023, message `invalid_transition:<from>-><to>`).

### 2.4 `booking_events` (status history)
| column | type | notes |
|---|---|---|
| id | bigint identity PK | |
| booking_id | uuid | FK `bookings` on delete cascade |
| from_status | text null | null for the creation event |
| to_status | text | |
| note | text null | the new customer note, if the note changed in that update |
| actor | uuid null | staff user id; null = customer/system |
| created_at | timestamptz | |

Written **only** by trigger `bookings_log_event` (after insert, and after update of `status` or `customer_note`). Everything in it is customer-visible by design, so there is no internal-notes column anywhere. (If internal notes are wanted later, put them in a separate staff-only table; RLS is row-level, so a column on `bookings` would leak to the customer.)

---

## 3. Security model

### 3.1 Staff detection: `staff` table + `private.is_staff()`
```sql
create or replace function private.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff s
                     where s.user_id = (select auth.uid()) and s.active) $$;
```
Why this over `app_metadata.role`:
- **Instant revocation.** A JWT claim lives until the access token expires (1 h by default); a deactivated mechanic keeps access until then. The table check is evaluated on every query.
- **No admin API needed.** `app_metadata` can only be written with the service-role key or by editing `auth.users.raw_app_meta_data` in SQL. A table row is a one-line, auditable `insert` in the SQL editor.
- **Cannot be forged by the user.** Users can change `user_metadata` themselves (never use that), not the `staff` table (no write grant, no write policy).
- Cost: one indexed PK lookup per statement, cached per statement because policies call it as `(select private.is_staff())` (initPlan).

The function lives in schema `private`, which is **not** exposed by the Data API, so it cannot be called via REST. `authenticated` gets `usage` on `private` and `execute` on this one function only (needed to evaluate policies). The frontend calls `public.current_user_is_staff()` (security invoker wrapper) for the route guard; that is UX only, RLS is the real gate.

### 3.2 Privileges
Supabase's default privileges grant ALL on new `public` tables and EXECUTE on new functions to `anon` and `authenticated`. The migration revokes all of that per object and grants back only:

| object | anon | authenticated |
|---|---|---|
| `staff` | – | SELECT |
| `bikes` | SELECT | SELECT, INSERT, UPDATE |
| `bookings` | – | SELECT on every column **except `tracking_token_hash`**; UPDATE on `(status, customer_note)` only |
| `booking_events` | – | SELECT |
| `create_booking(...)` | EXECUTE | EXECUTE |
| `get_booking_by_token(text)` | EXECUTE | EXECUTE |
| `claim_my_bookings()` | – | EXECUTE |
| `current_user_is_staff()` | – | EXECUTE |
| schema `private` | – | USAGE; EXECUTE on `is_staff()` only |

Consequence for the frontend: **never `select('*')` on `bookings`** (Postgres rejects `*` when a column is not granted). `BookingsApi` uses an explicit column list constant.

Grants decide *what kind* of access a role can have; RLS decides *which rows*. Both must allow an action.

### 3.3 RLS policies (as in `0001_init.sql`)
```sql
-- staff
create policy staff_select_staff on public.staff for select to authenticated
  using ((select private.is_staff()));

-- bikes
create policy bikes_select_public on public.bikes for select to anon
  using (status <> 'sold');
create policy bikes_select_authenticated on public.bikes for select to authenticated
  using (status <> 'sold' or (select private.is_staff()));
create policy bikes_insert_staff on public.bikes for insert to authenticated
  with check ((select private.is_staff()));
create policy bikes_update_staff on public.bikes for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
-- no delete policy: mark as 'sold'

-- bookings (no policy for anon at all)
create policy bookings_select_own on public.bookings for select to authenticated
  using (user_id = (select auth.uid()));
create policy bookings_select_staff on public.bookings for select to authenticated
  using ((select private.is_staff()));
create policy bookings_update_staff on public.bookings for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
-- no insert policy (create_booking is security definer), no delete policy

-- booking_events (read-only; written by trigger)
create policy booking_events_select_own on public.booking_events for select to authenticated
  using (exists (select 1 from public.bookings b
                 where b.id = booking_events.booking_id and b.user_id = (select auth.uid())));
create policy booking_events_select_staff on public.booking_events for select to authenticated
  using ((select private.is_staff()));
```

Role matrix (what each role can do through the API):

| | anon | customer (authenticated, not staff) | staff |
|---|---|---|---|
| bikes | read non-sold | read non-sold | read all, insert, update |
| bookings | **nothing** (only via the two RPCs) | read own rows | read all, update status + note |
| booking_events | nothing | read own bookings' events | read all |
| staff | nothing | nothing | read |

### 3.4 Security-definer rules followed
- Every `security definer` function has `set search_path = ''` and fully-qualified names (`public.bookings`, `auth.users`, `auth.uid()`, `private.*`). Built-ins (`sha256`, `gen_random_uuid`, `now`) resolve from `pg_catalog`, which is always searched.
- Execute revoked from `public`, `anon`, `authenticated`, then granted explicitly.
- Trigger functions are in `private` and have no execute grants (Postgres checks trigger-function EXECUTE only at `create trigger`).
- `create_booking` writes only the columns it computes; the caller cannot set `status`, `user_id`, `reference` or the token.

---

## 4. RPCs

### 4.1 `create_booking`
```
public.create_booking(p_name text, p_email text, p_phone text, p_service text,
  p_bike_type text, p_date date, p_slot text, p_message text, p_consent boolean,
  p_bike_id text default null) returns jsonb   -- {"reference": "SH-7K3QF9", "token": "<64 hex>"}
```
Server-side checks (mirror plan.md 2.4, so the server rejects anything the form would):
- name trimmed 2–80; email lower-cased, ≤ 254, `^[^@\s]+@[^@\s]+\.[^@\s]+$`; phone empty or `^\+?[0-9 ()-]{7,20}$`.
- service in the 10 allowed ids; bike type in the 8 `BIKE_TYPES` keys.
- date: after today **in Europe/London**, at most today + 60, ISO weekday 2–6 (Tue–Sat); Saturday only `morning`.
- message trimmed 10–1000; consent must be `true`.
- `p_bike_id` only with `test-ride`, and the bike must exist and be `available`.
- Not checked: bank holidays (no data source; staff simply suggest another day).

Abuse limits:
- **Per email: max 3 bookings in a rolling 24 h** (`rate_limited`). A transaction-scoped advisory lock per email makes the count exact under concurrency.
- **Global: max 30 bookings per rolling hour** (`busy`). Protects the 500 MB free database from scripted floods that rotate email addresses. A two-mechanic shop never gets near it.
- Not done: per-IP limits. PostgREST exposes request headers through `current_setting('request.headers', true)`, but I am **not certain** which client-IP header Supabase forwards reliably, and a spoofable header is no limit. If abuse appears, add Cloudflare Turnstile (free) verified in an Edge Function; that is a phase-3 option, not needed now.

Linking: if the caller is signed in and the submitted email equals their **confirmed** account email, `user_id` is set immediately; otherwise null.

Error contract (supabase-js `error.message`; PostgREST returns HTTP 400 for these SQLSTATEs):

| message | form reaction |
|---|---|
| `invalid:name`, `invalid:email`, `invalid:phone`, `invalid:service`, `invalid:bikeType`, `invalid:slot`, `invalid:consent` | show that field's existing error message |
| `invalid:date:required` / `:past` / `:tooFar` / `:closed` | the matching date message from plan.md |
| `invalid:slot:saturday` | Saturday message |
| `invalid:message:short` / `:long` | matching message |
| `invalid:bike` | "That bike is no longer available. Choose 'Something else' or another bike." |
| `rate_limited` | "You've already sent 3 requests today. Please call us on 020 7946 0321." |
| `busy` | "We're getting a lot of requests right now. Please try again later or call us." |
| network error / anything else | "We couldn't send your request. Please try again, or call us." Form data stays filled in. |

### 4.2 `get_booking_by_token(p_token text) returns jsonb`
Returns `null` for malformed or unknown tokens (no error, no hint which). Otherwise only non-personal fields:
`reference, service, bikeId, bikeType, preferredDate, slot, status, customerNote, createdAt, updatedAt, history[{status, note, at}]`.
**Not returned:** name, email, phone, message, user id. Rationale: a tracking link may be forwarded or shoulder-surfed.

### 4.3 `claim_my_bookings() returns integer`
For the signed-in user: if `auth.users.email_confirmed_at` is set, sets `user_id` on all bookings with the same email and `user_id is null`. Returns how many. Called by `AuthStore` after every `SIGNED_IN` event (cheap, idempotent). Safe because email confirmation is on: someone who registers a victim's address cannot confirm it.

### 4.4 `current_user_is_staff() returns boolean`
For the `/staff` guard and the header link. UX only.

---

## 5. Auth flows (Supabase Auth, email + password, PKCE)

Client options: `createClient(url, key, { auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } })`.

| flow | how |
|---|---|
| Customer sign-up | `/sign-up`: `auth.signUp({ email, password, options: { emailRedirectTo: <origin><base>account } })`. Shows "Check your inbox to confirm your email." No session until confirmed (because "Confirm email" is on). |
| Confirm | Link opens `/account?code=...`; supabase-js exchanges the code (`detectSessionInUrl`). **PKCE caveat:** the link must be opened in the same browser that signed up (the code verifier sits in its localStorage). Copy on the page says so. |
| Link past bookings | On `SIGNED_IN`, `AuthStore` calls `rpc('claim_my_bookings')`; `/account` then lists `bookings` (own rows via RLS) with their `booking_events`. |
| Sign-in (customer and staff) | `/sign-in`: `auth.signInWithPassword`. Afterwards: staff → `/staff`, others → `returnUrl` or `/account`. |
| Sign-out | `auth.signOut()` (scope `local`), navigate to `/`. |
| Password reset | `/sign-in` "Forgot password?" → `auth.resetPasswordForEmail(email, { redirectTo: <origin><base>reset-password })`. `/reset-password` waits for the `PASSWORD_RECOVERY` event, then `auth.updateUser({ password })`. Same-browser caveat as above. Always show the same "If an account exists, we've sent a link" message (no account enumeration). |
| Staff accounts | Not self-service. The user creates them in the dashboard and inserts a `staff` row (checklist in section 8). Recommend enabling TOTP MFA for staff later (free); not part of phase 2. |
| Magic link | Not implemented (brief allows "email + password, or magic link"; password keeps it to one email per sign-up). |

Auth settings: minimum password length 10, "Confirm email" on, "Secure email change" on, leaked-password protection is **Pro-only** (not available on free). Disable anonymous sign-ins and all OAuth providers.

**Free-plan email limits (important):** Supabase's built-in email sender is for testing only. As far as I know (please verify in the dashboard, these limits have changed over time): it is rate-limited to a few emails per hour, and since late 2024 it only delivers to addresses that are members of the project's organisation. So with the default sender, **only the user's own email addresses receive confirmation/reset emails**; that is fine for a portfolio demo. For real customers, configure custom SMTP with a free tier (e.g. Brevo free plan, 300 emails/day), which is free but means another account; decision for the Lead/user.

**Redirect URLs** (Auth → URL Configuration):
- Site URL: `https://<github-user>.github.io/spokehouse/`
- Additional redirect URLs: `http://localhost:4200/**`, `https://<github-user>.github.io/spokehouse/**`

`emailRedirectTo`/`redirectTo` are built at runtime from `document.baseURI` (respects `<base href>`), so the same code works locally and on Pages.

Other free-plan facts: a project **pauses after 7 days without activity** (restore by hand in the dashboard; a paused project makes the booking form show the network-error message, so the form must fail gracefully); 500 MB database; 2 free projects per organisation.

---

## 6. Frontend changes

Ownership follows plan.md section 4: core/data/shared/app files belong to the Lead/foundation builder; each new page folder gets one builder. `@supabase/supabase-js` is a **new dependency** (MIT, free) and needs the Lead's approval per plan.md ("No new dependencies").

### 6.1 Environment config
`ng generate environments` → `src/environments/environment.ts` (production) and `environment.development.ts`, wired via `fileReplacements` in `angular.json`:
```ts
export const environment = {
  supabase: {
    url: 'https://<project-ref>.supabase.co',
    publishableKey: 'sb_publishable_...',   // public by design; RLS protects the data
  } as { url: string; publishableKey: string } | null,
};
```
Setting `supabase: null` keeps the site in **demo mode** (phase-1 behaviour: no network, demo notice, mailto). This is how the site runs before the project exists, and how unit tests run. The URL and publishable key may be committed; the secret key and DB password never go into the repo (add `supabase/.temp/` and `.env*` to `.gitignore`).

### 6.2 Services (`src/app/core/supabase/`)
- `SupabaseService` (`providedIn: 'root'`): `client(): Promise<SupabaseClient>` creates the client once via `await import('@supabase/supabase-js')` (keeps ~50 kB gz out of the initial bundle). `enabled = environment.supabase !== null`. Exposes an injection token `SUPABASE_CLIENT_FACTORY` so tests can swap in a fake.
- `AuthStore` (`providedIn: 'root'`, signals): `session = signal<Session | null>(null)`, `user = computed(...)`, `isStaff = signal(false)`, `ready = signal(false)`, `isSignedIn = computed(...)`. `init()` is called lazily (on first visit to an auth route, or at start-up **only if** a `sb-<ref>-auth-token` key exists in localStorage), subscribes to `onAuthStateChange`, on `SIGNED_IN` calls `claim_my_bookings` and `current_user_is_staff`. Methods: `signUp`, `signIn`, `signOut`, `requestPasswordReset`, `updatePassword`.
- `BookingsApi`: `create(req: BookingRequest, bikeId?)` → `{ reference, token }` or a typed `BookingError` (`{ kind: 'field', field, rule } | { kind: 'rate-limited' } | { kind: 'busy' } | { kind: 'network' }`); `byToken(token)`; `mine()`; `staffQueue(filter)`; `updateStatus(id, status, note)`. One `BOOKING_COLUMNS` string constant, never `*`.
- `BikesApi`: `list()` (public), `upsert`, `setStatus`; merges DB rows with `BIKES` for illustration colours; falls back to `BIKES` if the request fails or demo mode.

### 6.3 Guards (`src/app/core/guards/`)
- `authGuard` (`CanMatchFn`): waits for `AuthStore.ready`, else `UrlTree` to `/sign-in?returnUrl=...`.
- `staffGuard` (`CanMatchFn`): signed in **and** `isStaff()`, else `/sign-in` or `/account`. Using `canMatch` means the staff chunk is not even downloaded for non-staff.
- `demoModeGuard`: when `supabase` is null, auth/track routes redirect to `/booking`.

### 6.4 Routes (all lazy `loadComponent`, titles "… · Spokehouse")
| route | folder | guard | content |
|---|---|---|---|
| `/track/:token` | `pages/track` | none | Reference, service label, date, slot, status as text + step list (not colour alone), customer note, history. Unknown token: "We couldn't find that booking. Check the link or call us." `noindex` meta. |
| `/sign-in` | `pages/auth` | none | Email + password, "Forgot password?", link to sign-up. |
| `/sign-up` | `pages/auth` | none | Email, password (+ show/hide), confirmation notice. |
| `/reset-password` | `pages/auth` | none | New password form after recovery link. |
| `/account` | `pages/account` | `authGuard` | "Your bookings" list (reference, date, status), link to each `/track`-style detail rendered from own rows, sign-out. |
| `/staff` | `pages/staff` | `staffGuard` | Queue table (filter by status, sorted by preferred date), detail panel: change status (only allowed next states), customer note (≤ 500), save; tab "Bikes": status select per bike, edit/add form. |

Header: small "Sign in" / "Account" link (and "Staff" for staff), rendered only when not in demo mode. Not in the main nav order of plan.md.

### 6.5 Booking form: demo → real
In `pages/booking` (Builder C):
- If `bookingsApi.enabled`: hide the demo notice; submit button label "Send request"; on valid submit call `BookingsApi.create`, disable the button and show "Sending…" (`aria-live="polite"`), map server errors onto the same field errors / error summary (4.1 table).
- Confirmation: "Thanks, {name} – we've received your request." Reference shown large; tracking link `<base>track/<token>` with a "Copy link" button; text "Keep this link: it's the only way to see your booking's status without an account." Plus "Create an account to see all your bookings" link (`/sign-up`). Mailto button removed in real mode.
- The tracking link is only in the page; it is **not emailed** (no email sending of our own). Optional later: a Database Webhook/Edge Function to email it; out of scope.
- If not enabled: phase-1 behaviour unchanged.

### 6.6 Copy and acceptance criteria to update (Lead)
- Footer privacy line → "No cookies and no tracking. Booking requests are stored only to handle your repair." Add a short privacy section on `/visit` (what is stored, why, how long: e.g. deleted 12 months after collection, on request by email).
- G2 → "No request to any host except the site's own origin and `<project-ref>.supabase.co`; no cookies; nothing in local/session storage **until the user signs in, signs up or requests a password reset** (supabase-js then stores the session and the PKCE code verifier)." Anonymous booking and tracking do not write storage if `AuthStore` is not initialised.
- B1, B10 apply only in demo mode; new criteria in 7.3.
- `RefurbishedBike.status` gains `'sold'` (hidden from the public list).

---

## 7. Testing

### 7.1 Unit tests (Vitest, `ng test`)
- Provide a fake via `SUPABASE_CLIENT_FACTORY`: an object with `rpc`, `from().select().eq().order()` chains and `auth.*` methods built from `vi.fn()` returning `{ data, error }`. No network.
- `BookingsApi`: maps form model → RPC params (`p_*` names, trimmed values, `p_date` as `YYYY-MM-DD`); maps every error string in 4.1 to the right `BookingError`; network rejection → `{ kind: 'network' }`; selects use `BOOKING_COLUMNS` (assert no `'*'`).
- `AuthStore`: signals after `SIGNED_IN`/`SIGNED_OUT`; `claim_my_bookings` called once per sign-in; `isStaff` from `current_user_is_staff`.
- Guards: return `UrlTree`s correctly for anon / customer / staff / demo mode.
- Booking page: demo mode vs real mode, sending state, server field error lands on the right control, confirmation shows reference + link.
- Track page: renders status as text, history, not-found state.

### 7.2 RLS / SQL tests (QA, against the real project)
File: `supabase/tests/rls.sql` (QA owns it). Plain SQL run with psql as `postgres`, everything in **one transaction ending in `rollback`**, so it leaves no data:
```bash
psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```
`SUPABASE_DB_URL` (contains the DB password) is set in the shell only, never committed. Pattern:
```sql
begin;
-- fixtures as postgres
insert into auth.users (id, email, email_confirmed_at, aud, role)
values ('00000000-0000-0000-0000-0000000000c1', 'cust@example.com', now(), 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000c2', 'other@example.com', now(), 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000s1', ...);  -- use valid hex uuids
insert into public.staff (user_id, display_name) values ('...s1', 'Test Mechanic');

-- act as anon
set local role anon;
set local request.jwt.claims = '{"role":"anon"}';
do $$ begin
  perform 1 from public.bookings;          -- must raise insufficient_privilege
  raise exception 'FAIL: anon can read bookings';
exception when insufficient_privilege then null; end $$;
reset role;

-- act as a customer
set local role authenticated;
set local request.jwt.claims = '{"sub":"...c1","role":"authenticated","email":"cust@example.com"}';
do $$ begin
  if (select count(*) from public.bookings where user_id <> '...c1') > 0 then
    raise exception 'FAIL: customer sees other bookings'; end if;
end $$;
reset role;
rollback;
```
Use `set local request.jwt.claims` (this is what `auth.uid()` reads). Dates in tests must be computed from `(now() at time zone 'Europe/London')::date` (next Tuesday etc.), never hard-coded. If preferred, the same cases can be written with pgTAP (`create extension pgtap` is available on Supabase) and `supabase test db`, but that needs the Supabase CLI + Docker; plain SQL works with just psql.

Required cases:
1. anon: `select` on `bookings`, `booking_events`, `staff` fails; `insert/update/delete` on every table fails; `bikes` returns no `sold` rows; cannot update bikes.
2. anon `create_booking`: valid call returns reference `^SH-[A-HJ-NP-Z2-9]{6}$` and 64-hex token; each invalid input returns its exact error (name 1 char, bad email, phone `abc`, unknown service, today, past, +61 days, a Sunday, a Monday, Saturday afternoon, 9-char message, 1001-char message, consent false, bike with non-test-ride service, reserved bike `canal`); 4th booking for the same email in 24 h → `rate_limited`; email case-insensitivity (`A@x.com` vs `a@x.com` counts together); status of a new booking is `received` and one `booking_events` row exists.
3. `get_booking_by_token`: correct token → object with exactly the documented keys (assert no `name`/`email`/`phone`/`message` keys); wrong token, malformed token, upper-case token → `null`.
4. customer: sees own bookings only; sees events of own bookings only; cannot update status or note; cannot select `tracking_token_hash` (permission denied); `select *` on bookings fails (documented behaviour); cannot read `staff`; cannot insert/update bikes; `current_user_is_staff()` = false.
5. `claim_my_bookings`: links bookings with the same email and null `user_id`; does not touch other emails or already-linked rows; returns 0 for a user with `email_confirmed_at is null`; anon cannot execute it.
6. staff: reads all bookings and events; valid transitions succeed and log an event with `actor` = staff id; invalid transition (`received → ready`, anything from `collected`) fails with `invalid_transition`; cannot update `email`/`name`/`user_id` (permission denied); can update bike status to `sold`; deactivated staff (`active = false`) loses all of it.
7. privileges: `private.is_staff()` not callable by anon; `has_function_privilege('anon', 'private.new_booking_reference()', 'execute')` = false; no table in `public` has RLS disabled (`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity` returns 0 rows).
8. Re-run both migrations: no errors (idempotency).

Also run the dashboard **Security Advisor** and **Performance Advisor** (Database → Advisors) and attach the result to `docs/qa-report.md`.

### 7.3 E2E (Playwright, `e2e/backend.spec.ts`, QA)
Runs against `ng serve` with the development environment pointing at the real project. Gate with an env var (`E2E_SUPABASE=1`) so the default e2e run stays offline. Use unique emails per run (`e2e+<timestamp>@<user's own domain or org email>`) to avoid the rate limit, and keep runs small because of the free-plan email limits.
1. Anonymous booking: fill the form for next Tuesday → confirmation shows reference + tracking link; open the link → status "Received".
2. Server-side validation: bypass the client by calling the RPC from the test (`page.evaluate` or `request.post` to `/rest/v1/rpc/create_booking` with the publishable key) with a Monday date → 400 `invalid:date:closed`.
3. Rate limit: 4 RPC calls with the same email → the 4th fails; UI shows the "call us" message.
4. Staff: sign in with a **test staff account whose credentials come from env vars** (`E2E_STAFF_EMAIL`, `E2E_STAFF_PASSWORD`, never committed) → `/staff` lists the booking → set "Confirmed" with a note → tracking page shows "Confirmed" and the note; mark a bike "Reserved" → `/bikes` shows it.
5. Guards: anon visiting `/staff` and `/account` → redirected to `/sign-in`; a customer visiting `/staff` → `/account`.
6. Customer account: sign-up email confirmation cannot be automated with the built-in sender; QA uses a pre-confirmed customer test account (created by the user, credentials in env vars) → sign in → `/account` lists bookings made earlier with that email (claim works).
7. a11y: axe on `/track/<token>`, `/sign-in`, `/account`, `/staff` (0 serious/critical).
8. Network: requests go only to the site origin and `<ref>.supabase.co`.

Test data clean-up: after e2e, the user (or QA with the DB URL) runs `delete from public.bookings where email like 'e2e+%';` as `postgres`.

---

## 8. Manual checklist for the USER (no secrets go into the repo)

1. Create a Supabase account (free) and a **new project** "spokehouse", region London or Frankfurt. Store the generated **database password** in your password manager only.
2. Project Settings → Data API: confirm the Data API is on and exposed schemas are `public` (and `graphql_public`) only. Do **not** add `private`.
3. SQL Editor: paste and run `supabase/migrations/0001_init.sql`, then `0002_seed_bikes.sql`. (Or with the Supabase CLI: `supabase link` + `supabase db push`.) Run Database → Advisors → Security and confirm no errors.
4. Authentication → Sign In / Providers: Email provider on, **Confirm email on**, Secure email change on, minimum password length 10; anonymous sign-ins off; no OAuth providers.
5. Authentication → URL Configuration: Site URL `https://<your-github-user>.github.io/spokehouse/`; Redirect URLs `http://localhost:4200/**` and `https://<your-github-user>.github.io/spokehouse/**`.
6. (Optional) Authentication → Emails: adjust the confirmation and reset templates to say "Spokehouse (demo)". Decide whether to set up free custom SMTP; without it, only your own organisation's addresses receive emails.
7. Create the first staff account: Authentication → Users → "Add user" → "Create new user", your email + a strong password, tick "Auto confirm user". Then in the SQL editor:
   ```sql
   insert into public.staff (user_id, display_name)
   select id, 'Hannah Price' from auth.users where email = '<your staff email>';
   ```
   (Repeat for a second test staff account for e2e if wanted.) To remove access: `update public.staff set active = false where user_id = '...';`.
8. (For e2e) create one pre-confirmed **customer** test account the same way (no `staff` row).
9. Project Settings → API Keys: copy the **Project URL** and the **publishable key** (`sb_publishable_...`; legacy projects: the `anon` key) and give them to the Lead for `src/environments/environment*.ts`. **Never** copy the secret / `service_role` key anywhere.
10. For QA's SQL tests only: give the connection string to QA via a local environment variable (`SUPABASE_DB_URL`), not in any file in the repo.
11. Remember the free project pauses after 7 days without traffic: open the dashboard and click "Restore" if the booking form says it can't send.

---

## 9. Open points and risks

- **SQL not executed yet** (see top). Most likely friction: exact error text surfaced by PostgREST (should be `error.message` = the raised message), and the Supabase default privileges, which the migration overrides explicitly either way.
- **Keep in sync:** service ids (`services.ts` + `test-ride`/`other`), `BIKE_TYPES` keys, length limits and opening days exist in both `booking-validators.ts` and `create_booking`/CHECK constraints. Changing one needs a new migration. A unit test should assert the frontend id list equals a constant copied from the SQL (QA can grep the migration).
- **Opening days are hard-coded** in `create_booking` (Tue–Sat, Saturday morning only), matching `OPENING_HOURS`. Holidays/closures are not modelled.
- **Email limits on the free plan** (section 5) limit customer accounts to the user's own addresses unless custom SMTP is configured; anonymous booking + tracking link works without any email.
- **Data retention (GDPR-style hygiene):** bookings hold names, emails, phones. Suggest a later migration with a `pg_cron` job (free on Supabase) deleting bookings 12 months after `collected`/`cancelled`. Not in phase 2.
- **Tracking token in the URL path:** visible in browser history and GitHub Pages access logs (GitHub's, not ours). Acceptable for a repair status; add `<meta name="referrer" content="no-referrer">` on the track page so it never leaks via Referer.
- Default privileges for **future** objects still grant to `anon`/`authenticated`. Every future migration must repeat the revoke/grant pattern (or add `alter default privileges in schema public revoke ... from anon, authenticated` once the team is comfortable with it).

---

## 10. v1 scope note (Lead decision, 2026-12-05)

Implemented in v1: anonymous booking storage, tracking links (`/track/:token`), staff sign-in with password reset (`/staff/sign-in`) and the staff area (`/staff`). **Not in v1:** customer self-service accounts (`/sign-up`, `/account`, `/reset-password` for customers, the `claim_my_bookings` call in `AuthStore`), because Supabase's free built-in email only reaches the project team. The SQL stays as is; add these once free custom SMTP (e.g. Brevo) is configured. The booking-submitter choice lives in the `BOOKING_SUBMITTER` token's default factory (not app.config) so the backend code stays in the lazy booking chunk.
