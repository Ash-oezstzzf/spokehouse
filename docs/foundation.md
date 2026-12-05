# Foundation: API reference for page builders

Everything below is owned by the Lead. Do not edit these files; ask for changes.
Your page lives in `src/app/pages/<page>/<page>.ts` and must stay a **default export** (routes use `loadComponent: () => import(...)`). Replace the placeholder freely (`.ts` + `.html` + `.css` + `.spec.ts`, `<page>.content.ts` for copy).

## Shell (already done, don't repeat)
- `app.html`: skip link → `<app-header>` → `<main id="main" tabindex="-1">` with `<router-outlet>` → `<app-footer>`. Focus moves to `<main>` after every in-app navigation (not on fragment links).
- Route titles are set in `app.routes.ts` (`ROUTE_TITLES`). Don't set titles in pages.
- Router: `withComponentInputBinding()` (query params bind to `input()`s of the routed page, e.g. `readonly service = input<string>()` receives `?service=`), `withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' })`. No view transitions.
- Your page renders exactly one `<h1>`. Wrap sections in `<section class="section"><div class="container">…`.
- The header already shows the open-status badge on wide screens and in the mobile menu; pages that need it (home hero, visit) add their own `<app-open-status-badge>`.

## Shared components (`src/app/shared/…`, all standalone + OnPush)

| Import | Selector | Inputs | Notes |
|---|---|---|---|
| `OpenStatusBadge` from `shared/open-status-badge/open-status-badge` | `app-open-status-badge` | `live = false` | Text + icon + colour; refreshes every 60 s. Set `[live]="true"` on at most one per page if you want `role="status"`. |
| `CtaButton` from `shared/cta-button/cta-button` | `app-cta-button` | `link` (required, string or commands array), `label` (required), `variant: 'primary' \| 'secondary' \| 'ghost' = 'primary'`, `queryParams`, `fragment`, `arrow = false`, `block = false`, `ariaLabel` | `tel:`/`mailto:`/`http(s):` → plain `<a href>`, else `<a routerLink>`. Example: `<app-cta-button link="/booking" [queryParams]="{ service: s.id }" label="Request this service" variant="secondary" />` |
| `CtaBand` from `shared/cta-band/cta-band` | `app-cta-band` | `title`, `text`, `label` (default to `SITE_CONTENT.cta`), `queryParams` | Full-width closing band with H2 + primary button to `/booking`. Put it directly in the page, not inside a `.container`. |
| `HoursTable` from `shared/hours-table/hours-table` | `app-hours-table` | `compact = false`, `caption = 'Opening hours'`, `hideCaption = false` | `<table class="table">` with `<caption>`, Mon→Sun; London weekday row gets class `is-today` and the text "(today)". Non-compact adds Day/Hours column headers. |
| `ServiceCard` from `shared/service-card/service-card` | `app-service-card` | `service` (required `Service`), `compact = false`, `headingLevel: 2 \| 3 = 3` | Full: `<article id="{service.id}">`, ticket label `SVC-0n`, icon, price + "plus parts", duration, "Included" `<ul>`, "Request this service" → `/booking?service=<id>`. Compact (home): whole card links to `/services#<id>`, no list. Use inside `.u-grid-auto`. |
| `Header`, `Footer` | | | Shell only. |

## Core helpers (`src/app/core/…`)

| File | Exports |
|---|---|
| `site-content.ts` | `SITE_CONTENT` (plan §2.1 copy: `nav`, `status`, `hours`, `footer`, `cta.book`, `cta.prices`, `cta.band`, `service.includes/duration/request/plusParts`), `ROUTE_TITLES`, `NAV_ITEMS` |
| `fill.ts` | `fill(template, values)`: `fill('{count} available', { count: 4 })` |
| `format.ts` | `formatPrice(pounds, from?)` → `£1,450` / `from £95`; `formatTime('08:00')` → `8:00`; `formatPeriod({open, close})` → `8:00–18:30`; `formatDay(2)` → `Tuesday`; `DAY_NAMES`; `formatLongDate('2026-12-15')` → `Tuesday 15 December 2026`; `formatWeight(15.8)` → `15.8 kg` |
| `london-time.ts` | `londonNow(date?)` → `{ weekday, minutes, isoDate }` in Europe/London; `toMinutes('18:30')`; `addDaysIso('2026-12-31', 1)` → `2027-01-01`; `weekdayOfIso(iso)` (0 = Sunday) |
| `open-status.ts` | `getOpenStatus(date, hours): OpenStatus`; `describeOpenStatus(status)` → "Open now · until 18:30" etc.; `CLOSING_SOON_MINUTES = 30` |
| `clock.ts` | `CLOCK` token (`() => Date`), `injectNow(intervalMs = 60000): Signal<Date>` (call in a field initialiser) |

**Never call `new Date()` in components.** Use `inject(CLOCK)()` or `injectNow()`, so tests can fix the time:
`providers: [{ provide: CLOCK, useValue: () => new Date('2026-12-08T10:00:00Z') }]` (Tue 10:00 GMT). Write test instants in UTC (`…Z`).
Booking date rules: today in London = `londonNow(inject(CLOCK)()).isoDate`; tomorrow = `addDaysIso(today, 1)`; max = `addDaysIso(today, 60)`; closed days = `weekdayOfIso(iso)` is 0 or 1; Saturday = 6.

## Data (`src/app/data/…`, copy verbatim from plan.md)

| File | Exports |
|---|---|
| `models.ts` | all interfaces from plan §3 (`Service`, `RefurbishedBike`, `OpeningHours`, `Weekday`, `FaqItem`, `BookingRequest`, `OpenStatus`, `BikeType`), `BIKE_TYPES` (select labels) |
| `services.ts` | `SERVICES` (8, plan order), `SERVICE_CATEGORIES` (`{ id, label }[]`, order of H2s), `POPULAR_SERVICES` (3), `findService(id)` |
| `bikes.ts` | `BIKES` (5), `BIKE_CONDITIONS` (labels), `AVAILABLE_BIKE_COUNT` (4), `findBike(id)`. `illustration.frameColor` is a token value like `var(--c-accent)`: bind with `[style.color]`. |
| `opening-hours.ts` | `OPENING_HOURS`, `WEEK_ORDER` (Mon→Sun) |
| `faq.ts` | `FAQ` (6) |
| `business.ts` | `BUSINESS` (`name, street, town, phone, phoneHref, email, emailHref`) |

## CSS (global, `src/styles.css`; see design.md §9)
Layout `.container`, `.container--narrow`, `.section`, `.stack` (`--stack-gap`), `.cluster`, `.u-grid-auto` (`--grid-min`). Type `.u-label`, `.u-mono`, `.u-price`, `.u-muted`, `.u-lead`, `.u-prose`, `.u-center`, `.dim-rule` (heading underline). Components `.btn` + `--primary|--secondary|--ghost|--sm|--block`, `.card`, `.card--link`, `.card__rule`, `.badge` + `--open|--closed`, `.field`, `.field__label|__hint|__error|__req`, `.input`, `.select`, `.textarea`, `.check`, `.alert` + `--ok|--error`, `.alert__title`, `.faq`, `.faq__body`, `.table`, `.num`, `.table-scroll`, `.chain`, `.u-grid-bg`, `.visually-hidden`.
Component CSS: tokens only, no hex values. Budget: 6 kB warning per component stylesheet.

## Build facts
- Initial bundle is ~270 kB raw / ~73 kB gzip; Angular core + router alone are ~245 kB raw, so plan G1's "≤ 200 kB raw" cannot be met. Budget set to 280 kB warning. Keep page code in your lazy chunk: don't import page files from shared/core.
- `npm run build:pages` builds with `--base-href /spokehouse/` and copies `index.html` → `404.html`.
- The production build has `inlineCritical: false` (CSP-safe, no inline `onload`).
- Tests: `npx ng test --watch=false` (Vitest + jsdom). jsdom applies component CSS, and elements with `display: none` can't take focus.
