# QA report: Spokehouse frontend (demo mode + mock backend)

Date: 2026-12-05. Scope: acceptance criteria in `docs/plan.md` §5 (G, H, S, B, R, V, N) and the connected-mode flows from `docs/backend-plan.md` §7.3, exercised against the dev-only mock backend. The SQL/RLS side is covered separately in `docs/backend-qa.md`.

## Setup

- `@playwright/test` ^1.65.2 and `@axe-core/playwright` ^4.14.1 (devDependencies, same as pinwall).
- `playwright.config.ts`, two projects, each served by `scripts/serve-dist.mjs` (a static server that answers unknown paths with `index.html`, like GitHub Pages does with `404.html`):
  - **demo**: the production build (`dist/spokehouse`) on `127.0.0.1:4350`. This is what visitors get.
  - **mock**: a development build (`dist/spokehouse-dev`) on `127.0.0.1:4351`, opened with `?mockBackend=1`. Production builds strip the mock (it sits behind `ngDevMode`), so connected mode can only be tested in a dev build. A static dev build is steadier than `ng serve` (no watcher, no HMR socket).
- Commands: `npm run build:e2e`, then `npm run e2e`. Locally the tests use the installed Edge (`channel: 'msedge'`). CI uses Chromium.
- Every test fixes the clock (`page.clock.setFixedTime`) to **Tue 8 Dec 2026, 10:00 London** and runs with timezone `Europe/London`, so the open-status and date rules give the same answers whatever day CI runs.
- The mock keeps its data in memory, so a full page load starts again from the seed. Tests that must see an earlier change (staff change → tracking page, bike status → /bikes) navigate inside the app with `history.pushState` + `popstate`, which goes through the Angular router.
- Files: `e2e/site.spec.ts` (all pages, navigation, a11y, layout, network), `e2e/booking.spec.ts` (demo booking), `e2e/backend.spec.ts` (mock backend), `e2e/helpers.ts`.
- CI: `.github/workflows/ci.yml` runs unit tests, `build:e2e`, the e2e suite on Chromium (uploads traces on failure), and the GitHub Pages build with checks for `404.html` and the base href. Actions are pinned by full commit SHA. `.github/dependabot.yml` covers npm (weekly, grouped) and GitHub Actions. There is no deploy job yet.

**Result:** 67 e2e tests. The full suite passed **3 times in a row** (67/67 each run, about 58 s per run). The navigation and mobile-menu tests also passed 75 more runs (`--repeat-each=25`) after the flake fixes below. Unit tests: 200 passed. `ng build`: no warnings.

## Criteria

| ID | Result | How it was checked |
|---|---|---|
| G1 | **Fail (open)** | Build has no budget warnings and every page is its own lazy chunk, but the initial JS is **283 kB raw** (77 kB transferred), above the 200 kB target. About 280 kB of that is Angular itself (core 173 kB + router 103 kB in the stats). App code in `main` is under 25 kB. The 200 kB target can't be met with the Angular router. The `angular.json` budget is already 320 kB. Decision for the Lead: change G1 to "≤ 320 kB raw / ≤ 90 kB transferred". |
| G2 | Pass | e2e: every page plus a demo booking submit. No request leaves the origin, no cookies, `localStorage` and `sessionStorage` are empty. In mock mode only the origin is contacted. |
| G3 | Pass | e2e: `lang="en-GB"` and the exact title on every route. Titles also checked after in-app navigation. |
| G4 | Pass | grep of `src/` finds no CHF and no German. Price formats are covered by the existing unit tests and spot-checked in e2e (`from £95`, `£1,450`). |
| G5 | Pass | e2e: the footer disclaimer, the `tel:` link and the `mailto:` link on every page. |
| G6 | Pass (after fix 2) | e2e: exactly one H1 per page. The skip link is the first tab stop and focuses `<main>`. Focus moves to `<main>` after each nav click. |
| G7 | Pass (after fix 3) | e2e: the mobile menu sets `aria-expanded`, Esc closes it and focus returns to the button, a link closes it. Keyboard toggling of the FAQ is tested too. |
| G8 | Pass | e2e: axe with the WCAG 2.0/2.1/2.2 A+AA tags, **0 violations of any impact**, light and dark, on all 9 demo routes. The same in mock mode on `/track/<token>`, `/staff/sign-in`, `/staff` (queue with detail open) and the Bikes tab. |
| G9 | Pass | e2e: no horizontal overflow at 320 px on all 9 demo routes and on the track, sign-in, queue/detail and bikes views in mock mode. |
| G10 | Pass | axe runs in dark with `prefers-color-scheme: dark`. Checked visually on track and staff. |
| G11 | Not e2e | Covered by `styles.css` reduced-motion overrides. Not measured automatically. |
| G12 | Pass (unit) | Existing open-status unit tests. e2e: Tue 10:00 shows "Open now · until 18:30". |
| H1–H5 | Pass | e2e (H1, H2, H4, part of H5) plus the existing unit specs. |
| S1–S5 | Pass | e2e: 5 category headings in order, 8 CTAs, `from £95`, 6 closed `<details>` that toggle with Enter, CTA → booking with the service preselected. |
| B1 | Pass | e2e: demo notice visible on load (demo mode only, as backend-plan §6.6 says). |
| B2 | Pass | e2e: the summary is focused, "There are 7 problems with your request", 7 links, the links focus their fields. |
| B3 | Pass (after fix 1) | e2e: errors appear only after blur, `aria-invalid` and `aria-describedby` are set. |
| B4 | Pass | e2e: today, the past, Sunday, Monday and +63 days are each rejected with the right message. Wednesday is accepted, with "Picked: Wednesday 9 December 2026". |
| B5 | Pass | e2e: Saturday afternoon gets the Saturday message. Saturday morning is accepted. |
| B6 | Pass | e2e: `abc` invalid; `07700 900123`, `+44 20 7946 0321` and empty are valid. |
| B7 | Pass | e2e: the counter text updates. The polite live region is empty below 900 and announces at 950. |
| B8 | Pass | e2e: visible labels, fieldset/legend for the slot, `required` on the 7 required fields only. |
| B9–B11 | Pass | e2e: the heading is focused and contains the name, the summary shows every value with labels and the long date, no request on submit, the mailto subject and body are URL-encoded (`&` → `%26`), "New request" resets the form and focuses the name field. |
| B12 | Pass | e2e: `?service=full-service`, an unknown id ignored, `?service=test-ride&bike=millrace` prefill. |
| R1–R5 | Pass | e2e: 5 cards, no `<img>`, Towpath reserved → `/booking?service=other`, test-ride links, prices. |
| V1–V7 | Pass | e2e: `<address>` contents, a 7-row table with Tuesday marked "today", a named `role="img"` map, no iframe, all four directions plus the made-up note, `tel:` CTA. |
| `/visit#directions` | Pass | e2e: direct load scrolls the section into view, below the sticky header. |
| N1, N2 | Pass | e2e: `/wheelie` and `/does/not/exist` show the 404 page in the normal layout, and both links work. |
| N3 | Pass | Checked locally and in CI: `npm run build:pages` makes `404.html` identical to `index.html`, with `<base href="/spokehouse/">`. |
| Backend 7.3 (mock) | Pass | e2e: a stored booking shows the reference, the tracking link and no mailto, and the new booking is trackable. Tracking shows status as text, the current step, the note, the history, and no personal data. Unknown and malformed tokens show "not found". Staff guard: wrong password, a customer account is denied. Staff: only the allowed next statuses are offered, received → confirmed → in progress → ready → collected (final), the note is saved and shows on the tracking page. Bike status changes show on `/bikes`. Sign-out guards `/staff` again. The real-Supabase run (`E2E_SUPABASE=1`) is not written yet: there is no project. |

### Visual check (dev server :4340, mock backend; 390 and 1280 px, light and dark)

`/track/<token>`, `/staff/sign-in`, `/staff` (queue, booking detail, status change, Bikes tab). Layout, contrast and stepper are fine in all four combinations, with no overflow at 390. Notes, not bugs:
- The mock seeds drop-off days relative to "today" without skipping closed days (for example a Sunday drop-off in the queue). This is dev data only.
- On desktop the sticky detail panel is taller than the viewport, so its top scrolls under the header when you scroll far down. It is still usable.

## Bugs found and fixed

1. **Field errors didn't appear on blur after the first field** (B3). `pages/booking/booking.ts` recomputed errors only on `form.events`. Once the group was touched, blurring another field changed only that control's touched state, so the group emitted nothing and the error stayed hidden until some other value changed. **Fix:** also merge each control's `events`. Unit regression test added in `booking.spec.ts`; it fails without the fix.
2. **Focus didn't move to `<main>` if a link was clicked before the first navigation finished** (G6, flaky e2e). `app.ts` skipped "the first NavigationEnd". A click during the initial lazy load cancels navigation 1, so the click's navigation was skipped instead. **Fix:** skip only navigation `id === 1`.
3. **The mobile menu snapped shut on a slow first load** (G7, flaky e2e). The header closes the menu on every NavigationEnd, including the late end of the initial navigation, after the visitor has already opened it. **Fix:** ignore navigation `id === 1`. Unit test added in `header.spec.ts`; the existing test now starts with an initial navigation.
4. **Staff bike availability never reached the public site.** The staff Bikes tab says "Sold bikes disappear from the public bikes page", but `/bikes` and the home teaser only used the built-in `BIKES` constant. backend-plan §6.2 asks for a public list with the constant as the offline fallback. **Fix:** `BookingsApi.publicBikes()` reads `id,status` (anon RLS already hides sold bikes) and `withAvailability()` in `data/bikes.ts` applies the result. It falls back to `BIKES` in demo mode, on any error, or when the table is empty. `/bikes` (list + count) and the home teaser count use it. The fake client now lets non-staff read non-sold bikes, as RLS does. Unit tests were added, and the e2e test covers it end to end. Demo mode is unchanged: no request, the same output.

## Left open

- **G1 size target** (see above): needs a decision to change the criterion. The code is fine.
- **Test-ride bookings don't send `p_bike_id`.** `SupabaseBookingSubmitter` calls `api.create(request)` without the `?bike=` id, so a stored test ride has `bike_id = null`. The bike name is still in the prefilled message. backend-plan §4.1 expects the id, so the server-side "bike must be available" check never runs. This is a small change in `pages/booking` (Builder C).
- **Initial redirects:** with fixes 2 and 3, an initial load that the router redirects (only `/staff` → `/staff/sign-in`) counts as navigation 2. It focuses `<main>` without scrolling, which does no harm.
- **The dev mock forgets data on reload.** A tracking link from a mock booking opened by full page load shows "not found". This only affects the dev mock; the real backend persists. The e2e tests navigate inside the app instead.
- **E2E against a real Supabase project** (backend-plan §7.3, gated by `E2E_SUPABASE=1`) waits for the project and the test accounts (env vars).
- Some `src/` files touched in the fixes weren't Prettier-formatted before this pass. I left them as they were to keep the diff small.
