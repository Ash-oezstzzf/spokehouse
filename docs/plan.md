# Plan: Spokehouse Cycle Repair website

Binding source: `docs/brief.md` (updated: Spokehouse, Millbrook UK, English only). This plan is the single source for routes, copy, data and file ownership.
Copy is British English (tyre, colour, centre), friendly "we/you" voice. Prices in whole pounds: `£65`, `from £95`, `£1,450`. No language switch, no i18n layer: copy lives in typed constants.

---

## 1. Sitemap

| Route | Page folder | Nav label | Primary CTA |
|---|---|---|---|
| `/` | `pages/home` | Home | "Request a repair" → `/booking` |
| `/services` | `pages/services` | Services & prices | "Request this service" → `/booking?service=<id>` |
| `/booking` | `pages/booking` | Book a repair | Submit "Check request" |
| `/bikes` | `pages/bikes` | Refurbished bikes | "Request a test ride" → `/booking?service=test-ride&bike=<id>` |
| `/visit` | `pages/visit` | About & visit | "Call us" → `tel:+442079460321` |
| `**` | `pages/not-found` | (not in nav) | "Back to home" → `/` |

All pages lazy-loaded with `loadComponent`. Router: `withComponentInputBinding()`, `withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })`. Each route sets `title` to the full page title (see §2.1); the default Angular `TitleStrategy` is enough.

### Page purposes and sections (in order)

**Home** — answer "can you fix it, are you open, what does it cost" in one screen.
1. Hero: H1, lead, open-now badge, address line, CTAs (primary booking, secondary services).
2. Popular services: 3 cards (flat tyre repair, basic service, e-bike service) + link "All services and prices".
3. How it works: 3 numbered steps.
4. Refurbished teaser: count of available bikes + link.
5. Hours & address block: compact hours table, address, link to `/visit`.
6. Closing CTA band.

**Services & prices** — transparent price list.
1. Page header (H1 + intro).
2. Price note (labour vs parts).
3. Service list grouped by category (Quick fixes, Servicing, Wheels, E-bike, Bike fitting). Each: name, price, duration, "Included" list, CTA link.
4. FAQ (6 items, native `<details>/<summary>`).
5. Closing CTA band.

**Booking request** — collect a valid request; no data leaves the browser.
1. Page header + demo notice (visible before the form).
2. Form (fields §2.4); error summary appears above the form on a failed submit.
3. Aside: "What happens next" (3 bullets) + phone/email.
4. After valid submit: form replaced by confirmation panel (summary, demo note, mailto button, "New request").

**Refurbished bikes** — show what is for sale.
1. Page header + quality promise (checked, 6-month warranty).
2. Bike grid (cards: SVG illustration, name, type, key specs `<dl>`, price, status text, CTA).
3. Note: in-store sales only, no reservations online, no delivery.

**About & visit** — who we are, where we are, when.
1. Page header.
2. Our story (2 short paragraphs) + team (2 people, initials avatars, no photos).
3. Address & contact (`<address>`, tel: and mailto: links).
4. Opening hours table (today marked with the text "today", not colour alone) + open-now badge.
5. Getting here: bus, train, bike, car; inline SVG schematic map.
6. Accessibility note.

**404** — recover the visitor. H1, short text, links to Home and Services.

---

## 2. Page copy (final, paste-ready)

### 2.1 Shared (header, footer, badge, CTA, titles) — `core/site-content.ts`

| key | text |
|---|---|
| skipLink | Skip to main content |
| brandName | Spokehouse |
| brandTagline | Cycle Repair · Millbrook |
| nav.home / services / booking / bikes / visit | Home / Services & prices / Book a repair / Refurbished bikes / About & visit |
| nav.menu / nav.close | Menu / Close menu |
| status.open | Open now · until {time} |
| status.closingSoon | Closing soon · at {time} |
| status.closed | Closed · opens {day} at {time} |
| status.today / tomorrow | today / tomorrow |
| hours.closed | Closed |
| footer.address | Spokehouse Cycle Repair · 14 Foundry Lane · Millbrook |
| footer.phone / email | 020 7946 0321 / hello@spokehouse.example |
| footer.disclaimer | Spokehouse is a fictional business; this is a demo site. The town, address, phone number and email are made up. |
| footer.privacy | No cookies, no tracking, no data collected. |
| footer.copy | © 2026 Spokehouse (demo) |
| cta.book | Request a repair |
| cta.prices | See prices |
| cta.band.title | Bike playing up? |
| cta.band.text | Send us a request and we'll get back to you within one working day. |

Route titles (`title` in routes): "Spokehouse Cycle Repair · Millbrook" (home), "Services & prices · Spokehouse", "Book a repair · Spokehouse", "Refurbished bikes · Spokehouse", "About & visit · Spokehouse", "Page not found · Spokehouse".

Times are shown 24-hour (`8:00`, `18:30`). Price format: `£15`, `from £95`, `£1,450`; label `plus parts`.

### 2.2 Home — `pages/home/home.content.ts`

| key | text |
|---|---|
| hero.eyebrow | Bike repair workshop in Millbrook |
| hero.title | Broken bike? We'll get you rolling again. |
| hero.lead | Two mechanics, fair fixed prices and short waits. We can often fix a puncture while you wait. |
| hero.address | 14 Foundry Lane, Millbrook |
| popular.title | Most requested |
| popular.all | All services and prices |
| steps.title | How it works |
| step 1 | **Request** — Fill in the form or give us a ring. We'll confirm your slot within one working day. |
| step 2 | **Drop off** — Bring your bike in on the day. We look at it together and quote the price before we start. |
| step 3 | **Pick up** — We'll call as soon as it's ready. Pay by card, contactless or cash. |
| bikes.title | Refurbished in our workshop |
| bikes.text | Checked second-hand bikes with a 6-month warranty. {count} available right now. |
| bikes.link | See refurbished bikes |
| visit.title | Opening hours & address |
| visit.link | Directions and more about us |

### 2.3 Services & prices — `pages/services/services.content.ts`

| key | text |
|---|---|
| title | Services & prices |
| intro | Fixed prices for labour, no surprises. If we find something else while we work, we'll ask you first. |
| priceNote | Prices are for labour and include VAT. Parts are charged at shop price, and only after we've checked with you. |
| includes / duration / request | Included / Time needed / Request this service |
| categories | quick = Quick fixes · service = Servicing · wheels = Wheels · ebike = E-bike · fitting = Bike fitting |
| faq.title | Frequently asked questions |

**Services (data: `SERVICES`):**

| id | category | name | price | duration | popular |
|---|---|---|---|---|---|
| flat-repair | quick | Puncture repair | £15 | About 20 min, often while you wait | yes |
| brake-adjust | quick | Brake adjustment | £20 | About 30 min | |
| gear-adjust | quick | Gear adjustment | £22 | About 30 min | |
| basic-service | service | Basic service | £65 | 1 working day | yes |
| full-service | service | Full service | £140 | 2–3 working days | |
| wheel-build | wheels | Wheel building | from £95 | 3–5 working days | |
| ebike-service | ebike | E-bike service | £110 | 2 working days | yes |
| bike-fitting | fitting | Bike fitting | £120 | 90 min, by appointment | |

Descriptions and "Included" items:
- **flat-repair** — "Patch or replace the inner tube and check the tyre." · Patch or replace inner tube · Check tyre and rim tape · Set tyre pressure
- **brake-adjust** — "So you stop when you mean to." · Check pads · Adjust brakes · Test ride
- **gear-adjust** — "No more jumping chain." · Adjust front and rear mechs · Check cables · Lube chain
- **basic-service** — "The yearly check for your everyday bike." · Safety check · Adjust brakes and gears · Clean and lube chain · Check tyre pressure and bolts
- **full-service** — "Stripped, cleaned and set up again – like new." · Everything in the basic service · Deep-clean drivetrain · True wheels · Check and grease bearings · Replace cables (parts extra)
- **wheel-build** — "Hand-built wheels made to measure." · Advice on rim, hub and spokes · Built by hand · Spoke tension measured and recorded · Free re-true after 200 miles
- **ebike-service** — "Care for the bike and the drive system." · Everything in the basic service · Motor and battery diagnostics · Software update (where available) · Check connectors
- **bike-fitting** — "Fewer aches, more fun on the bike." · Chat about aches and goals · Set saddle height, position and bars · Your measurements in writing

**FAQ (`FAQ`, 6 items):**
1. **Do I need an appointment?** Not for punctures and small fixes: just drop by. For servicing, e-bikes and fitting, please request a slot first.
2. **How long does a repair take?** Small repairs are usually done the same day; a service takes 1–3 working days. We'll give you an exact time when you drop off.
3. **What do parts cost?** Parts are added to the labour price at shop price. We always ask before replacing anything.
4. **Do you work on all e-bike brands?** The bike side, yes. For motors and batteries we cover the common mid-drive systems; please ask first about hub motors.
5. **How can I pay?** Card, contactless or cash.
6. **Can I borrow a bike while mine is in?** Yes. With a full service we lend you a town bike for free, while we have one available.

### 2.4 Booking request — `pages/booking/booking.content.ts`

| key | text |
|---|---|
| title | Book a repair |
| intro | Tell us what's wrong with your bike. We'll reply within one working day with a suggested slot. |
| demoNotice | Please note: this is a demo site. The form doesn't send anything – your details stay in your browser. |
| required | Fields marked * are required. |
| submit | Check request |
| errorSummary.title | There {is/are} {count} problem(s) with your request: — render "There is 1 problem with your request" / "There are 3 problems with your request" |
| next.title | What happens next? |
| next.1 / 2 / 3 | We review your request and suggest a slot. / You bring your bike in and we confirm the price. / We call as soon as it's ready. |
| next.callUs | Rather talk? Call 020 7946 0321 |
| done.title | Thanks, {name} – your request is complete. |
| done.demo | Because this is a demo, nothing has been sent. You can email the request to us instead: your email app will open with everything filled in. |
| done.summary | Your details |
| done.mailto | Send by email |
| done.again | New request |
| mail.subject | Repair request: {service} |

**Fields** (in order, `*` = required). Errors appear after a field is blurred or on submit, below the field, linked via `aria-describedby`; the field gets `aria-invalid="true"`; each message starts with an icon and the visually present word "Error:" (not colour alone).

| field | type | label | rule | error message(s) |
|---|---|---|---|---|
| name* | text, autocomplete=name | Your name | trimmed 2–80 chars | Enter your name (at least 2 characters). |
| email* | email, autocomplete=email | Email address | required; `Validators.email` + a dot after the @ | Enter a valid email address, like name@example.com. |
| phone | tel, autocomplete=tel | Phone number (optional) | empty OR `^\+?[0-9 ()-]{7,20}$` | Enter a valid phone number, like 07700 900123. |
| service* | select | Service | a `SERVICES` id, `test-ride` or `other`; preselected from `?service=` | Choose a service. |
| bikeType* | select | Type of bike | a `BIKE_TYPES` key | Choose your type of bike. |
| date* | date | Preferred drop-off day | ≥ tomorrow, ≤ today + 60 days, not Sunday or Monday (Europe/London) | Choose a preferred day. · Choose a day from tomorrow onwards. · Choose a day within the next 60 days. · We're closed on Sundays and Mondays – choose Tuesday to Saturday. |
| slot* | radio group in fieldset/legend | Drop-off time | `morning` or `afternoon`; Saturday only `morning` | Choose a drop-off time. · On Saturdays we only take bikes in the morning. |
| message* | textarea, counter "{n} of 1000 characters" | What's wrong with your bike? | trimmed 10–1000 chars | Describe the problem briefly (at least 10 characters). · Keep it under 1000 characters. |
| consent* | checkbox | I'm happy for Spokehouse to contact me about this request. | must be checked | Tick the box so we can contact you about your request. |

Options: slot morning "Morning (opening–12:00)", afternoon "Afternoon (13:30–18:30)". Extra service options: `test-ride` "Test ride (refurbished bike)", `other` "Something else / not sure". Hints: date "Tuesday to Saturday, from tomorrow"; message "For example: rear brake squeaks, chain slips in 3rd gear". With `?bike=<id>` the message is prefilled "Test ride: {bike name}".

### 2.5 Refurbished bikes — `pages/bikes/bikes.content.ts`

| key | text |
|---|---|
| title | Refurbished bikes |
| intro | We strip, check and set up every bike ourselves. Each one comes with a 6-month warranty and a free basic service after 3 months. |
| note | Bikes are sold in the workshop only – no delivery. Test rides any time during opening hours. |
| status | Available / Reserved |
| cta | Request a test ride |
| reservedCta | Reserved – ask about similar bikes (→ `/booking?service=other`) |
| spec labels | Year · Frame size · Wheels · Gears · Brakes · Weight · Condition |
| conditions | very-good = Very good · good = Good · used = Signs of use |

| id | name | type | year | frame | wheels | gears | brakes | weight | condition | price | status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| foundry | The Foundry | Town bike | 2017 | M (54 cm) | 700c | 7-speed hub | Roller brakes | 15.8 kg | Very good | £395 | available |
| ridgeway | The Ridgeway | Gravel bike | 2021 | L (56 cm) | 700c | 2×10 | Hydraulic disc | 10.4 kg | Very good | £850 | available |
| millrace | The Millrace | Steel road bike | 1989 | L (58 cm) | 700c | 2×7 | Rim brakes | 10.9 kg | Signs of use | £495 | available |
| canal | The Towpath | Electric hybrid | 2020 | M (52 cm) | 700c | 10-speed, 500 Wh mid-drive | Hydraulic disc | 24.5 kg | Good | £1,450 | reserved |
| sprocket | Little Sprocket | Kids' bike | 2019 | 20" wheel | 20" | 6-speed | V-brakes | 10.2 kg | Good | £160 | available |

Descriptions: Foundry "A classic everyday bike with lights, rack and new tyres." · Ridgeway "New chain and cassette, set up tubeless." · Millrace "Lugged steel frame, fresh bearings, original paint with patina." · Towpath "Battery tested at 88% capacity, 1,300 miles ridden." · Little Sprocket "For kids aged about 6 to 9, with new brake pads."

### 2.6 About & visit — `pages/visit/visit.content.ts`

| key | text |
|---|---|
| title | About & visit |
| story.title | Two mechanics, one workshop |
| story.p1 | Spokehouse opened in 2019 in an old print works on Foundry Lane. We fix everyday bikes, road bikes and e-bikes – honestly, quickly, and at prices you know before we start. |
| story.p2 | If it can be repaired, we repair it. And bikes nobody rides any more get a second life as refurbished bikes. |
| team | **Hannah Price** – mechanic, wheel building and bike fitting · **Sam Okafor** – mechanic, e-bikes and refurbished bikes |
| contact.title | Address & contact |
| hours.title | Opening hours |
| hours.today | today |
| hours.holidays | Closed on bank holidays. |
| directions.title | How to get here |
| directions.bus | By bus: routes 12 and 21 stop at Foundry Lane, 2 minutes' walk. |
| directions.train | By train: Millbrook station is a 10-minute walk – head down Station Road and turn left at the canal bridge. |
| directions.bike | By bike: racks right outside the door. |
| directions.car | By car: free 30-minute bays on Foundry Lane; you're welcome to pull into the yard to unload. |
| directions.fictional | Millbrook is a made-up town, so there's no real map link. |
| map.label | Schematic map: Spokehouse on Foundry Lane, between the canal and Millbrook station. |
| access.title | Accessibility |
| access.text | The workshop is step-free and the door is 1 metre wide. We're happy to help carry bikes in. |

Hours data: Mon closed · Tue–Fri 8:00–18:30 · Sat 9:00–16:00 · Sun closed.

### 2.7 404 — `pages/not-found/not-found.content.ts`

| key | text |
|---|---|
| title | This page has dropped its chain. |
| text | The page you're looking for doesn't exist (any more). One of these might help: |
| links | Back to home · Services & prices |

---

## 3. Data model and content organisation

No i18n library or language state. Every piece of copy is a typed `const` (`as const` or an explicit interface) so builders get autocompletion and the compiler catches missing keys. Templates bind to `protected readonly c = HOME_CONTENT;`. Interpolation via `fill(template, { count: 4 })` in `core/fill.ts`.

```ts
// src/app/data/models.ts
export type ServiceCategory = 'quick' | 'service' | 'wheels' | 'ebike' | 'fitting';
export interface Service {
  id: string;              // kebab-case, used in ?service=
  category: ServiceCategory;
  name: string;
  description: string;
  includes: readonly string[];
  pricePounds: number;     // whole pounds
  priceFrom: boolean;      // true -> "from £95"
  duration: string;
  popular?: boolean;       // shown on home
}

export type BikeStatus = 'available' | 'reserved';
export type BikeCondition = 'very-good' | 'good' | 'used';
export interface RefurbishedBike {
  id: string;
  name: string;
  type: string;
  year: number;
  frameSize: string;
  wheelSize: string;
  gears: string;
  brakes: string;
  weightKg: number;
  condition: BikeCondition;
  pricePounds: number;
  status: BikeStatus;
  description: string;
  illustration: { style: 'town' | 'road' | 'gravel' | 'ebike' | 'kids'; frameColor: string };
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;      // 0 = Sunday (JS convention)
export interface OpeningPeriod { open: string; close: string } // 'HH:mm', 24h, London local
export type OpeningHours = Record<Weekday, OpeningPeriod | null>; // null = closed

export interface FaqItem { id: string; question: string; answer: string }

export type BikeType = 'town' | 'road' | 'mountain' | 'gravel' | 'ebike' | 'kids' | 'cargo' | 'other';
export const BIKE_TYPES: Record<BikeType, string> = {
  town: 'Town / everyday bike', road: 'Road bike', mountain: 'Mountain bike', gravel: 'Gravel bike',
  ebike: 'E-bike', kids: "Kids' bike", cargo: 'Cargo bike', other: 'Other',
};

export interface BookingRequest {
  name: string; email: string; phone: string;
  service: string; bikeType: BikeType; date: string; // 'YYYY-MM-DD'
  slot: 'morning' | 'afternoon'; message: string; consent: boolean;
}

export interface OpenStatus {
  state: 'open' | 'closing-soon' | 'closed';  // closing-soon = under 30 min to close
  until?: string;                              // closing time when open
  nextOpenDay?: Weekday; nextOpenTime?: string; isToday?: boolean; isTomorrow?: boolean;
}
```

Data files (`src/app/data/`): `services.ts` (`SERVICES: readonly Service[]`), `bikes.ts` (`BIKES`), `opening-hours.ts` (`OPENING_HOURS`), `faq.ts` (`FAQ`), `business.ts` (`BUSINESS = { name: 'Spokehouse Cycle Repair', street: '14 Foundry Lane', town: 'Millbrook', phone: '020 7946 0321', phoneHref: 'tel:+442079460321', email: 'hello@spokehouse.example' }`).

Core utilities (`src/app/core/`):
- `site-content.ts`: shared copy from §2.1 (`SITE_CONTENT`).
- `fill.ts`: `fill(template, values)` replaces `{key}`.
- `london-time.ts`: `londonNow(date = new Date())` → `{ weekday, minutes, isoDate }` via `Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit' })`. Handles BST/GMT automatically.
- `open-status.ts`: pure `getOpenStatus(date: Date, hours: OpeningHours): OpenStatus` (unit-tested).
- `format.ts`: `formatPrice(pounds, from = false)` → `£1,450` / `from £95` (`Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 })`); `formatTime('08:00')` → `8:00`; `formatDay(weekday)` → `Tuesday`.

`src/index.html`: `<html lang="en-GB">`, `<base href="/">` in dev (production build uses `--base-href /spokehouse/`), meta description "Spokehouse Cycle Repair in Millbrook: fair fixed prices for bike repairs, servicing, wheel building and e-bikes. A fictional demo site."

Theme: no toggle. `styles.css` (Designer) defines tokens for light + `@media (prefers-color-scheme: dark)`, `color-scheme: light dark`, and `prefers-reduced-motion` overrides. System font stack only.

---

## 4. Component tree and file ownership

```
App (app.ts/html/css)        skip link, <app-header>, <main id="main" tabindex="-1"><router-outlet>, <app-footer>
├─ shared/header/HeaderComponent        logo (inline SVG) + nav (routerLinkActive, aria-current="page"),
│                                       mobile menu button (aria-expanded, aria-controls, Esc closes, focus returns)
├─ shared/footer/FooterComponent        address, tel/mailto links, compact hours, disclaimer, privacy line
├─ shared/open-status-badge/OpenStatusBadgeComponent   icon + text; signal `now` refreshed every 60 s (setInterval, cleared via DestroyRef)
├─ shared/cta-button/CtaButtonComponent inputs: link (string | any[]), queryParams?, variant 'primary'|'secondary', label; renders <a routerLink> (or <a href> for tel:/mailto:)
├─ shared/cta-band/CtaBandComponent     closing band (title, text, CtaButton → /booking)
├─ shared/hours-table/HoursTableComponent  <table> with <caption>, Mon→Sun, today marked "(today)"; input compact?: boolean
├─ shared/service-card/ServiceCardComponent  input service, compact?: boolean (home: compact; services: full)
└─ pages/
   ├─ home/HomePage
   ├─ services/ServicesPage   (+ faq-list.ts)
   ├─ booking/BookingPage     (+ booking-validators.ts, booking-confirmation.ts, mailto.ts)
   ├─ bikes/BikesPage         (+ bike-card.ts, bike-illustration.ts – inline SVG by style/colour)
   ├─ visit/VisitPage         (+ area-map.ts – inline SVG)
   └─ not-found/NotFoundPage
```

All components: standalone, `ChangeDetectionStrategy.OnPush`, `inject()`, `input()`/`output()`, `@if`/`@for`, no zone.js, no `NgClass`/`NgStyle`. Page components are default exports for `loadComponent`. Each component has `.ts` + `.html` + `.css` + `.spec.ts`. Booking form: typed reactive forms (`NonNullableFormBuilder`); Signal Forms allowed only if stable in the installed Angular version.

### Ownership (no two agents edit the same file)

**Lead / foundation builder (done and merged before page builders start):**
- `src/app/app.ts|html|css`, `app.routes.ts`, `app.config.ts`, `src/index.html`, `angular.json`, `package.json`
- `src/app/core/**` (site-content, fill, london-time, open-status, format + specs)
- `src/app/data/**` (models, services, bikes, opening-hours, faq, business)
- `src/app/shared/**` (all shared components + specs)
- Stub page components so all routes compile (each builder replaces its own stub)
- GitHub Pages build script: `ng build --base-href /spokehouse/` then copy `index.html` → `404.html`

**Designer:** `src/styles.css`, `docs/design.md`, `public/favicon.svg`.
**Builder A:** `src/app/pages/home/**`, `src/app/pages/not-found/**`
**Builder B:** `src/app/pages/services/**`, `src/app/pages/bikes/**`
**Builder C:** `src/app/pages/booking/**`
**Builder D:** `src/app/pages/visit/**`
**QA:** `e2e/**`, `playwright.config.ts`, `docs/qa-report.md` (page unit specs belong to their builder).

Rules: page copy lives in `<page>.content.ts` inside the page folder. A builder needing a change in core/data/shared asks the Lead. No new dependencies.

---

## 5. Acceptance criteria

### Global
- G1 `ng build` succeeds without budget warnings; initial JS ≤ 300 kB raw (lead, 5 Dec: Angular core + router alone are ~276 kB; the 200 kB target was not reachable); each page is its own lazy chunk.
- G2 No request to any host other than the site's own origin (Playwright network log); no cookies; nothing written to localStorage/sessionStorage.
- G3 `<html lang="en-GB">`; each route sets the title listed in §2.1. No language switch exists.
- G4 All prices match `^(from )?£\d{1,3}(,\d{3})?$`; no "CHF", no German text anywhere in `src/`.
- G5 Footer on every page shows the disclaimer "Spokehouse is a fictional business; this is a demo site…", `tel:+442079460321` and `mailto:hello@spokehouse.example`.
- G6 Skip link is the first focusable element and moves focus to `<main>`; after a route change focus moves to `<main>`; each page has exactly one H1.
- G7 Everything is keyboard operable with a visible focus indicator; mobile menu closes on Esc and returns focus to the menu button.
- G8 axe-core: 0 serious/critical violations on every route in light and dark schemes.
- G9 No horizontal scrolling at 320 px; layout usable up to 1920 px.
- G10 Dark theme applies when the OS prefers dark; no theme toggle.
- G11 With `prefers-reduced-motion: reduce`, no animation/transition longer than 0.01 s.
- G12 Open-status badge, clock mocked (Europe/London, independent of machine timezone): Tue 10:00 → "Open now · until 18:30"; Tue 18:10 → "Closing soon · at 18:30"; Sat 17:00 → "Closed · opens Tuesday at 8:00"; Mon 12:00 → "Closed · opens tomorrow at 8:00"; Tue 07:00 → "Closed · opens today at 8:00"; a summer date (BST) at 09:30 UTC on a Tuesday → open. State shown by text plus icon, not colour alone.

### Home
- H1 H1 reads "Broken bike? We'll get you rolling again."
- H2 Hero shows the open-status badge and "14 Foundry Lane, Millbrook"; primary CTA goes to `/booking`, secondary to `/services`.
- H3 Exactly 3 popular service cards (Puncture repair £15, Basic service £65, E-bike service £110) with durations.
- H4 Teaser text says "4 available right now" (count of `available` bikes).
- H5 Hours block lists all 7 days; Monday and Sunday show "Closed".

### Services & prices
- S1 All 8 services appear under 5 H2 category headings in the order of §2.3.
- S2 Each service shows price, duration and its "Included" items as a `<ul>`; wheel building shows "from £95".
- S3 Each "Request this service" link goes to `/booking?service=<id>` and the booking select arrives preselected.
- S4 FAQ: 6 `<details>/<summary>` items, all closed initially, toggle with Enter/Space.
- S5 The price note about VAT and parts is visible above the list.

### Booking request
- B1 Demo notice is visible above the form before any interaction.
- B2 Submitting the empty form shows a focused error summary with the correct count ("There are 7 problems with your request"), each item a link that moves focus to its field; no confirmation appears.
- B3 Each rule in §2.4 produces its exact message; errors appear only after blur or submit; invalid fields have `aria-invalid="true"` and `aria-describedby` pointing to the error.
- B4 Date: today, a past date, a Sunday, a Monday and a date more than 60 days ahead are each rejected with the matching message; the next Tuesday–Saturday is accepted.
- B5 Saturday + afternoon is rejected with the Saturday message.
- B6 Phone: empty valid, "abc" invalid, "07700 900123" and "+44 20 7946 0321" valid.
- B7 Character counter updates as you type; screen readers get a polite update near the limit (≥ 900).
- B8 Every input has a visible `<label>`; radios sit in a `<fieldset>` with `<legend>`; required fields show `*` and have `required`.
- B9 A valid submit replaces the form with the confirmation; its heading gets focus and contains the entered name; the summary shows every value (service and bike type as labels, date formatted like "Tuesday 15 December 2026").
- B10 No network request on submit. "Send by email" is `<a href="mailto:hello@spokehouse.example?subject=…&body=…">` with all fields URL-encoded.
- B11 "New request" resets the form (empty, untouched) and focuses the name field.
- B12 `?service=full-service` preselects "Full service"; unknown ids are ignored; `?service=test-ride&bike=millrace` preselects "Test ride" and prefills "Test ride: The Millrace".

### Refurbished bikes
- R1 5 bike cards, each with name, type, price and a `<dl>` with the 7 spec labels.
- R2 Status shown as text ("Available"/"Reserved"); The Towpath is reserved and its CTA goes to `/booking?service=other`.
- R3 Available bikes link to `/booking?service=test-ride&bike=<id>`.
- R4 Illustrations are inline SVG, `aria-hidden="true"`; no raster images.
- R5 Prices render as "£850" and "£1,450".

### About & visit
- V1 `<address>` contains "14 Foundry Lane", "Millbrook", the tel link and the mailto link.
- V2 Hours table has a `<caption>`, 7 rows Monday–Sunday, and the current London weekday is marked with the word "today".
- V3 Open-status badge is present and agrees with the hours table.
- V4 Directions cover bus, train, bike and car, plus the note that Millbrook is made up; no external map link.
- V5 Map is an inline SVG with `role="img"` and an accessible name equal to `map.label`; no iframe or tiles.
- V6 Team section names Hannah Price and Sam Okafor with initials avatars (no photos).
- V7 "Call us" CTA is `tel:+442079460321`.

### 404
- N1 An unknown path (e.g. `/wheelie`) shows the 404 page inside the normal layout with H1 "This page has dropped its chain." and title "Page not found · Spokehouse".
- N2 Links to Home and Services work.
- N3 Production build output contains `404.html` identical to `index.html`; base href is `/spokehouse/`.
