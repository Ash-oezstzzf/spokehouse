# Brief: Spokehouse (a fictional bike workshop)

## Why this site exists
A realistic small-business website, built as a portfolio and Fiverr sample ("custom Angular website for a local business").
Spokehouse is FICTIONAL. The footer must say so ("Spokehouse is a fictional business; this is a demo site"). Do not use any real business's name, logo, address, phone number or photos. Use fake contact details: phone 020 7946 0321 (UK range reserved for fiction), email hello@spokehouse.example.

## The business
Spokehouse Cycle Repair: a small bicycle repair workshop in the fictional town of Millbrook, UK (address: 14 Foundry Lane, Millbrook). Two mechanics. Services: quick fixes, full service, wheel building, e-bike service, bike fitting. They sell a few refurbished bikes. English only. Prices in GBP (e.g. "£65").

## Audience and goals
Locals with a broken bike, often on their phone. Top tasks:
1. See prices and what a service includes.
2. Know if the workshop is open right now and how long a repair takes.
3. Request a repair slot (booking request form).
4. Find the address and get directions.

## Hard constraints
- Angular 22: standalone, zoneless, signals, OnPush, new control flow. Routed, lazy-loaded pages.
- No backend, no paid services, no tracking, no cookies, no external fonts or CDNs (self-host or system fonts). Everything free and open-source.
- The booking form validates fully and shows a confirmation; since there is no backend, it says clearly that this demo does not send the request. (Optionally offer "send by email" via a mailto: link built from the form.)
- WCAG 2.2 AA: keyboard, focus, contrast, labels, reduced motion, no information by colour alone.
- Works at 320 px width up to wide desktop. Light and dark themes (follow the system).
- Fast: small bundle, images as SVG/CSS where possible (no stock photos).
- "Open now" uses the workshop's local time (Europe/London).
- Deploys to GitHub Pages later (base href /spokehouse/), with a 404.html copy for deep links.

## Backend (phase 2, decided by the user: "there has to be backend")
Supabase free plan (its own new project, Data API ON): Postgres + Supabase Auth + row-level security; the Angular app talks to it with `@supabase/supabase-js` (MIT). No server of our own to host.
- Booking requests are really stored (replaces the "demo does not send" notice).
- Customers: no account needed to book; each booking gets a reference and a secret tracking link to see its status. Optional customer account (email + password, or magic link) lists their own bookings.
- Staff (mechanic) login: a protected `/staff` area with the repair queue: change status (received → confirmed → in progress → ready for pickup → collected / cancelled), add a note visible to the customer, manage which refurbished bikes are available/reserved/sold.
- Security: RLS on every table (customers see only their own rows, staff role via an `app_metadata` claim or a `staff` table, anon may only INSERT a booking through a validated RPC), rate limiting/abuse limits for anonymous inserts, no service-role key in the frontend, email confirmation on.
- The Supabase project URL and anon key are public by design; they go in an environment file, never any secret key.

## Agent team (hierarchy)
- **Lead** (main session): writes this brief, assigns work, reviews and merges, makes final calls.
- **Planner**: sitemap, page copy, data model, component tree → `docs/plan.md`.
- **Designer**: visual direction, design tokens, type scale, component styles → `docs/design.md` + `src/styles.css`.
- **Builders**: implement pages in parallel, each in its own folder under `src/app/pages/<page>/`.
- **QA**: unit tests, Playwright e2e, axe checks, bug reports → `docs/qa-report.md`.
