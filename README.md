# Spokehouse Cycle Repair

A small-business website for a bicycle repair workshop in Millbrook, UK, built with Angular 22
(standalone components, zoneless, signals, lazy-loaded routes). It shows prices and services,
whether the workshop is open right now (Europe/London time), refurbished bikes for sale, a
booking request form, and directions.

> **Spokehouse is a fictional business; this is a demo site.** The town, address, phone number
> (from the UK range reserved for drama) and email address are made up. The booking form does not
> send anything: no backend, no cookies, no tracking, no external fonts or CDNs.

## Run

```bash
npm install
npm start            # dev server on http://localhost:4200
```

## Test

```bash
npm test -- --watch=false   # Vitest unit tests (or: npm run test:ci)
```

End-to-end and accessibility tests (Playwright + axe-core, `e2e/`):

```bash
npm run build:e2e    # production build (demo mode) + a development build for the mock backend
npm run e2e          # serves both on 127.0.0.1:4350 / :4351 and runs the tests
```

Project `demo` runs against the production build (what visitors get). Project `mock` runs the
connected flows (stored booking, tracking, staff) against the development build with
`?mockBackend=1`, because production builds strip the mock. Locally the tests use the installed
Microsoft Edge; CI installs Chromium. CI: `.github/workflows/ci.yml`. Results: `docs/qa-report.md`.

## Build

```bash
npm run build        # production build in dist/spokehouse/browser
npm run build:pages  # GitHub Pages build: base href /spokehouse/ plus 404.html for deep links
```

## Backend (Supabase)

The live GitHub Pages site (`npm run build:pages`) uses the real Supabase project set in
`src/environments/environment.pages.ts`. Local builds, unit tests and e2e tests use
`src/environments/environment.ts`, which has `supabase: null`: **demo mode**, where the booking form
sends nothing and `/track/...` and `/staff` show a "not connected" page. With
`supabase: { url, publishableKey }` set:

- the booking form stores requests through the `create_booking` RPC and shows a reference plus a
  secret tracking link (`/track/<token>`, status timeline from `get_booking_by_token`);
- staff sign in at `/staff/sign-in` (a discreet "Staff" link appears in the footer) and use `/staff`:
  repair queue grouped by status, allowed status changes, customer note, bike availability.

`@supabase/supabase-js` (MIT) is loaded with a dynamic import, so it is not in the initial bundle.
Database, RLS and RPCs: `supabase/migrations/`; design and security model: `docs/backend-plan.md`;
SQL test results: `docs/backend-qa.md`. Customer accounts (sign-up, "my bookings") are **not in v1**:
Supabase's built-in email only reaches the project team, so they need custom SMTP first (the SQL for
them, `claim_my_bookings`, is already in place).

**Dev-only mock backend:** on the dev server, open any page with `?mockBackend=1` to use in-memory
demo data in that browser tab (`?mockBackend=0` turns it off). Mock staff login and tracking token are
in `src/app/core/supabase/dev-mock-client.ts`. It is stripped from production builds.

### Setup checklist (no secrets go into the repo)

1. Create a free Supabase project "spokehouse" (region London or Frankfurt). Keep the database
   password in your password manager only.
2. Project Settings → Data API: Data API on, exposed schemas `public` (and `graphql_public`) only.
3. SQL Editor: run `supabase/migrations/0001_init.sql`, then `0002_seed_bikes.sql`. Then Database →
   Advisors → Security: no errors.
4. Authentication → Providers: Email on, Confirm email on, Secure email change on, minimum password
   length 10; anonymous sign-ins off; no OAuth providers.
5. Authentication → URL Configuration: Site URL `https://<github-user>.github.io/spokehouse/`;
   redirect URLs `http://localhost:4340/**` and `https://<github-user>.github.io/spokehouse/**`.
   Turn off "Allow new users to sign up" (only staff have accounts in v1; you add them yourself).
6. Create the staff account: Authentication → Users → Add user (tick "Auto confirm user"), then in
   the SQL editor:
   `insert into public.staff (user_id, display_name) select id, 'Hannah Price' from auth.users where email = '<staff email>';`
   (Revoke later with `update public.staff set active = false where user_id = '...';`.)
7. Project Settings → API Keys: copy the Project URL and the **publishable** key (`sb_publishable_...`)
   into `src/environments/environment.pages.ts`. Never use the secret / `service_role` key.
8. A free project pauses after 7 days without traffic; the booking form then asks people to call or
   email. Restore it from the dashboard.

## Docs

- `docs/brief.md`: the brief
- `docs/plan.md`: sitemap, copy, data model, acceptance criteria
- `docs/design.md`: design system (tokens live in `src/styles.css`)
- `docs/foundation.md`: shared components and helpers for page builders
