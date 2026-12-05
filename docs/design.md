# Design: Spokehouse Cycle Repair

Binding for builders. Tokens and base classes live in `src/styles.css`; component styles go in each component's own CSS and must use only the tokens below (no raw hex values in components).

## 1. Visual direction: "Job Sheet" (workshop craft, British high-street repair shop)

The site should feel like a mechanic's job sheet pinned on a workbench in a small British repair shop: warm off-white paper, steel-grey ink, a blueprint-blue line colour for technical details, and **one** bold accent, signal orange (the colour of a workshop stand clamp). Nothing glossy, no gradients-on-everything, no rounded "SaaS blobs".

Signature details:
- **Technical-drawing lines.** Thin 1px rules, dimension lines with tick ends (`|----|`) under section headings, small mono labels like `FIG. 01 / SERVICE` above headings.
- **Blueprint grid.** A faint 24px grid on the hero and the footer only (`.u-grid-bg`). Decorative, never behind body text paragraphs longer than two lines.
- **Spoke/chain motifs.** A spoked-wheel SVG in the hero, a chain-link divider between sections, a hub-and-spokes icon for the open/closed badge.
- **Mono for numbers.** All prices, durations, sizes, opening hours, phone numbers and spec values use the mono stack with `tabular-nums`. Text stays sans.
- **Square-ish geometry.** Small radii (2-6px). Cards look like tags or job tickets: a solid 1px border, a notched top-left corner label, and a hard offset shadow rather than a blur.

## 2. Colour tokens

Dark theme follows the system via `@media (prefers-color-scheme: dark)`. There is no manual toggle.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--c-bg` | `#f3eee4` paper | `#141619` steel | page background |
| `--c-surface` | `#fbf8f2` | `#1d2024` | cards, header, inputs |
| `--c-sunken` | `#e9e2d4` | `#0f1113` | price table header, code chips, footer |
| `--c-text` | `#1c1d1f` ink | `#ece6da` | body text |
| `--c-muted` | `#4f5257` | `#aaa59b` | secondary text, captions |
| `--c-accent` | `#b33a0c` signal orange | `#ff8b52` | primary buttons, key links, highlights |
| `--c-accent-hover` | `#952f08` | `#ffa475` | hover on primary |
| `--c-on-accent` | `#ffffff` | `#141619` | text on accent fills |
| `--c-line` | `#1d4f7c` blueprint | `#8ab9e8` | links, drawing lines, focus ring, mono labels |
| `--c-border` | `#7a7366` | `#77726a` | input/card borders (UI component, >= 3:1) |
| `--c-border-subtle` | `#d6cdbd` | `#34383d` | decorative dividers only (not a UI boundary) |
| `--c-focus` | = `--c-line` | = `--c-line` | focus ring |
| `--c-ok` / `--c-ok-bg` | `#1c6b39` / `#e3f0e6` | `#74d196` / `#16281d` | "open" badge, success message |
| `--c-bad` / `--c-bad-bg` | `#a1251a` / `#f6e2df` | `#ff8f84` / `#33191a` | "closed" badge, form errors |
| `--c-grid` | `rgb(29 79 124 / .08)` | `rgb(138 185 232 / .07)` | blueprint grid (decorative) |

### Measured contrast (WCAG 2.x relative luminance, computed with a script)

Text pairs (all >= 4.5:1):

| Foreground / background | Light | Dark |
|---|---|---|
| text / bg | 14.59 | 14.59 |
| text / surface | 15.91 | 13.16 |
| text / sunken | 13.09 | 15.22 |
| muted / bg | 6.78 | 7.39 |
| muted / surface | 7.40 | 6.67 |
| muted / sunken | 6.09 | 7.72 |
| accent / bg | 5.15 | 7.83 |
| accent / surface | 5.62 | 7.06 |
| accent / sunken | 4.62 | 8.17 |
| on-accent / accent (button) | 5.95 | 7.83 |
| on-accent / accent-hover | 7.81 | 9.34 |
| line (links) / bg | 7.38 | 8.79 |
| line / surface | 8.05 | 7.93 |
| line / sunken | 6.62 | 9.18 |
| ok / ok-bg | 5.57 | 8.34 |
| ok / surface | 6.17 | 8.80 |
| ok / bg | 5.65 | 9.76 |
| bad / bad-bg | 6.03 | 7.35 |
| bad / surface | 7.09 | 7.41 |
| bad / bg | 6.50 | 8.21 |
| text / ok-bg | 14.36 | 12.47 |
| text / bad-bg | 13.55 | 13.05 |

UI boundaries and focus (all >= 3:1):

| Pair | Light | Dark |
|---|---|---|
| border / bg | 4.06 | 3.80 |
| border / surface | 4.43 | 3.43 |
| border / sunken | 3.64 | 3.96 |
| focus ring / bg | 7.38 | 8.79 |
| focus ring / surface | 8.05 | 7.93 |

Rules: the focus ring always sits **outside** the element with a 3px offset, so it is measured against bg/surface, never against the accent fill (line vs accent is only 1.4:1). `--c-border-subtle` is decorative only; never use it as the only boundary of an input, button or card that must be perceived. Accent text on `--c-sunken` in light is 4.62: fine for normal text, do not lighten it.

## 3. Typography

System stacks only. No font downloads.

- `--font-sans`: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif`
- `--font-mono`: `ui-monospace, "SF Mono", "Cascadia Mono", "Segoe UI Mono", Menlo, Consolas, "Liberation Mono", monospace`

Fluid scale (ratio about 1.25, `clamp()` so 320px still fits):

| Token | Size | Use |
|---|---|---|
| `--fs-xs` | 0.8125rem | mono labels, badges, legal |
| `--fs-sm` | 0.9375rem | captions, helper text |
| `--fs-base` | 1.0625rem (17px) | body |
| `--fs-lg` | clamp(1.15rem, 1.05rem + .5vw, 1.3rem) | lead text, card titles |
| `--fs-xl` | clamp(1.35rem, 1.15rem + 1vw, 1.75rem) | h3 |
| `--fs-2xl` | clamp(1.6rem, 1.25rem + 1.8vw, 2.4rem) | h2 |
| `--fs-3xl` | clamp(2rem, 1.4rem + 3vw, 3.5rem) | h1 / hero |

- Body line-height 1.6; headings 1.15, weight 750, `letter-spacing: -0.01em`, `text-wrap: balance`.
- Mono labels (`.u-label`): `--fs-xs`, uppercase, `letter-spacing: .08em`, colour `--c-line`. Example: `FIG. 02 — PRICES`.
- Prices: `.u-mono` (mono + `font-variant-numeric: tabular-nums`). Write GBP as "£65" (whole pounds) or "£12.50"; "from £45" for ranges.
- Max line length: `--measure: 65ch` on prose (`.u-prose`).
- English only: `<html lang="en-GB">`. Use `overflow-wrap: break-word` so long words or email addresses never overflow at 320px.

## 4. Spacing, radii, shadows, layout

- Spacing (4px base): `--sp-1` 0.25rem, `--sp-2` 0.5rem, `--sp-3` 0.75rem, `--sp-4` 1rem, `--sp-5` 1.5rem, `--sp-6` 2rem, `--sp-7` 3rem, `--sp-8` 4rem, `--sp-9` 6rem.
- Section vertical rhythm: `.section` uses `padding-block: clamp(var(--sp-7), 6vw, var(--sp-9))`.
- Radii: `--r-sm` 2px (badges, inputs' inner chips), `--r-md` 4px (buttons, inputs), `--r-lg` 6px (cards). `--r-pill` 999px only for the status badge.
- Shadows: hard offset, like a ticket on a bench. `--shadow-card: 4px 4px 0 var(--c-border-subtle)`; on hover `--shadow-lift: 6px 6px 0 var(--c-line)`. `--shadow-pop: 0 8px 24px rgb(0 0 0 / .18)` only for the open mobile menu.
- Container: `.container` max 72rem, `padding-inline: clamp(1rem, 4vw, 2rem)`. `.container--narrow` 46rem for forms and FAQ.
- Grids: `.u-grid-auto` = `repeat(auto-fill, minmax(min(100%, 17rem), 1fr))`.
- Tap targets: minimum 44x44px for every interactive element (WCAG 2.5.8 needs 24, we go larger for phone users).

## 5. Motion

- Tokens: `--dur-fast` 120ms, `--dur-base` 200ms, `--dur-slow` 400ms; `--ease-out: cubic-bezier(.2,.7,.2,1)`.
- Allowed: colour/border transitions, card lift (translate -2px plus shadow), accordion marker rotation, hero wheel slow rotation (one 1.2s turn on load only, never infinite), mobile menu slide.
- `@media (prefers-reduced-motion: reduce)`: global rule sets all animation/transition durations to 0.01ms and `scroll-behavior: auto`. Builders must not rely on an animation to convey information.

## 6. Focus style

`:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 3px; }` everywhere. Inputs also get it (no "border-only" focus). Never `outline: none` without this replacement. Skip link `.skip-link` (first element in `app.html`, target `#main`) is visually hidden until focused, then shows as a surface chip top-left. Use `scroll-margin-top` on targets (set globally to the header height) so the sticky header never covers focused content (WCAG 2.4.11).

## 7. Components

### Header / nav
- Sticky, `--c-surface` background, 1px bottom border `--c-border`, height about 4rem. Left: wordmark "SPOKEHOUSE" in sans 800 (with "Cycle Repair" beneath as a `.u-label` on wide screens) and a small 28px spoked-wheel SVG. Right: nav links and, on desktop, a small primary button "Book a repair". No language switch (English only).
- Nav links: text colour `--c-text`, active route gets `aria-current="page"` styled with a 2px bottom bar in `--c-accent` **and** weight 700 (not colour alone).
- Mobile (< 48rem): a `<button class="btn btn--ghost" aria-expanded aria-controls="site-nav">` with a three-bar icon (bars drawn as 2px lines like spokes) and the visible text "Menu". Menu opens as a full-width panel under the header (`--c-surface`, `--shadow-pop`), links stacked at 48px height each with 1px subtle dividers. Escape closes and returns focus to the toggle; route change closes it. No focus trap needed (it's a disclosure, not a modal).

### Buttons (`.btn` + modifier)
- Base: inline-flex, gap `--sp-2`, min-height 44px, padding `0.625rem 1.25rem`, `--r-md`, weight 650, 1px border, `text-decoration: none`.
- `.btn--primary`: bg `--c-accent`, text `--c-on-accent`, border same as bg; hover bg `--c-accent-hover`; active `translate: 0 1px`.
- `.btn--secondary`: bg transparent, text `--c-text`, border `--c-text` (high contrast); hover bg `--c-sunken`.
- `.btn--ghost`: no border, text `--c-line`, underline on hover.
- `.btn--sm` min-height 36px for inline use only where spacing still gives a 44px target, `.btn--block` full width (forms on mobile).
- Disabled: `aria-disabled="true"` preferred; style opacity .55, cursor not-allowed. Do not use disabled submit buttons on the booking form: show errors instead.
- An arrow glyph `→` may follow the label (`aria-hidden="true"`).

### Cards
- `.card`: `--c-surface`, 1px `--c-border`, `--r-lg`, padding `--sp-5`, `--shadow-card`. Clickable cards: the whole card is the link via a stretched `::after` on the title link; hover lifts (`translate: 0 -2px`, `--shadow-lift`).
- **Service card**: top: `.u-label` ticket number (`SVC-01`), a 40px line icon in `--c-line`, title (h3, `--fs-lg`), 2-line description, a dashed rule (`border-top: 1px dashed var(--c-border)`), then a row: price `from £45` (mono, accent, weight 700) left, duration `⏱ 1–2 hrs` / `approx. 1 day` (mono, muted) right. "What's included" as a compact checklist using a drawn tick (CSS) plus text.
- **Bike card**: SVG side-view drawing (frame colour via `currentColor`, inherits `--c-line`) inside a `--c-sunken` 4:3 panel with the blueprint grid, a corner tag "Refurbished", name, spec list as `<dl>` in mono (Frame size, Gears, Year), price large mono, and an availability badge (reuse `.badge`).

### Price table
- Real `<table>` with `<caption>` (can be `.visually-hidden` if a heading precedes it), `<th scope="col">` and `<th scope="row">`.
- `thead` on `--c-sunken`, mono uppercase `--fs-xs` headers. Rows separated by 1px `--c-border-subtle`; row header weight 600. Price column right-aligned, mono, tabular-nums.
- Below 40rem: wrap in `.table-scroll` (`overflow-x: auto`, `tabindex="0"`, `role="region"`, `aria-label`) OR collapse to stacked rows with `data-label` pseudo-content; prefer the stacked version for <= 3 columns.
- "Included" cells use a tick glyph **plus** visually-hidden text ("included"); "not included" uses an en dash plus hidden text.

### Badge: open/closed status
- `.badge` pill: `--fs-xs`, mono, uppercase, padding `0.25rem 0.625rem`, 1px border in the status colour, background the status `-bg`.
- `.badge--open`: `--c-ok` text/border on `--c-ok-bg`, leading icon a **filled circle**, text "Open now · until 6:30 pm" (time computed in Europe/London).
- `.badge--closed`: `--c-bad` on `--c-bad-bg`, leading icon a **hollow circle with a slash**, text "Closed · opens Tue 8:00 am".
- Status is always conveyed by the words; icon shape differs too; colour is the third cue. Wrap the live status in `role="status"` only if it updates while the page is open.

### Form fields
- Structure: `.field` > `label.field__label` + optional `.field__hint` + control `.input` / `.select` / `.textarea` + `.field__error`.
- Label above the field, weight 600; required marked with the word "(required)" in muted text, not an asterisk alone.
- Control: `--c-surface` bg, 1px `--c-border` (>= 3:1), `--r-md`, min-height 44px, `font: inherit`, padding `0.625rem 0.75rem`. Hover: border `--c-text`. Focus: global focus ring.
- Error state: set `aria-invalid="true"` on the control; CSS turns border `--c-bad` at 2px and the `.field__error` shows: `--c-bad`, `--fs-sm`, weight 600, prefixed with a warning triangle icon (CSS `::before` "⚠" is fine, or inline SVG) and the word "Error:" visually-hidden. Link with `aria-describedby` (hint id + error id).
- On submit with errors: an error summary box at the top (`.alert.alert--error`, `tabindex="-1"`, focused) listing links to each invalid field.
- Success: `.alert.alert--ok` with a tick icon, heading, and the line saying this demo does not send the request, plus the optional mailto button.
- Checkboxes/radios: native, `accent-color: var(--c-accent)`, 1.25rem, with the label as a 44px-high click target.

### FAQ accordion
- Native `<details class="faq">` / `<summary>`. Each item: top border 1px `--c-border-subtle`, summary min-height 48px, weight 650, flex with a custom marker on the right: a small spoked "+" drawn by two 2px bars in `--c-accent` that rotates 45deg to an "x" when `[open]` (rotation disabled by reduced motion; the bars still change meaning via the open state the browser exposes). Hide default marker (`list-style: none` and `::-webkit-details-marker`).
- Answer body: `padding: 0 0 var(--sp-5)`, `.u-prose`.

### Footer
- `--c-sunken` background with the blueprint grid (`.u-grid-bg`), top border a chain-link divider (motif B).
- Three columns (stack on mobile): address (`<address>`: 14 Foundry Lane, Millbrook; Millbrook is fictional, so "Get directions" is a plain link styled as `.btn--ghost` to wherever the lead decides, no map embed or third-party script), opening hours as a `<dl>` or table in mono, contact (phone `020 7946 0321`, email `hello@spokehouse.example` as `tel:`/`mailto:` links).
- Bottom strip: the mandatory fictional-business notice in `--fs-sm` muted: "Spokehouse is a fictional business; this is a demo site." Plus "No cookies, no tracking."

### Alerts
`.alert` bordered box with a 4px left bar: `--ok` and `--error` variants use the status colours and always include an icon plus a heading word.

## 8. Illustrations and motifs (inline SVG, drawn by builders)

All SVGs: `stroke="currentColor"`, `fill="none"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, `vector-effect="non-scaling-stroke"` where scaled. Decorative ones get `aria-hidden="true" focusable="false"`; meaningful ones get `role="img"` plus `<title>`. Colour comes from CSS (`color: var(--c-line)`), so dark mode works for free.

### A. Hero: line-drawn bicycle in technical-drawing style
`viewBox="0 0 640 380"`, stroke-width 2 (main) and 1 (construction lines).
- Two wheels: circles r=110 at (150,250) and (490,250). Inner rim circle r=102. Hub circle r=8.
- Spokes: in each wheel, 16 lines from hub (r=8) to rim (r=102) at 22.5deg steps. Generate in the component with an `@for` over a computed signal array, or write them out. Thin (1px), `opacity .7`.
- Frame (stroke-width 3, `color: var(--c-text)`): rear hub (150,250) to bottom bracket (300,260) to front of top tube (440,130) to seat cluster (270,120) back to bottom bracket; seat stays (270,120) to (150,250); fork from (440,130) to (490,250). Seat post (270,120) to (258,85), saddle a short line (230,85)-(290,85). Stem/bar: (440,130) to (450,100) then a curve `Q 480 95 470 120` for the bar. Crank: circle r=22 at bottom bracket plus a line to (318,290).
- Chain: two lines bottom bracket ring to rear cog (r=14), dashed `stroke-dasharray="2 4"` to read as links.
- Technical overlay in `--c-line` at stroke-width 1: a dimension line under the bike from (150,372) to (490,372) with tick marks at both ends and a mono `<text>` "1080 mm" centred; a small leader line to the rear wheel with text "Ø 622". Optional: dashed centre lines through each hub.
- Motion: the front wheel's spoke group may rotate once (`transform-box: fill-box; transform-origin: center`) on load; disabled under reduced motion.
- Place on the right on desktop, above/below the headline on mobile; max-width 100%.

### B. Chain-link divider
A repeating horizontal pattern used as `<hr>`-like separator (`aria-hidden`, or a styled `<hr class="chain">`). Easiest as a CSS background: an SVG data URI tile 24x12: a rounded rect `x=1 y=2 width=14 height=8 rx=4` stroke 1.5 plus a small circle (pin) at each end, tiled with `background-repeat: repeat-x`. Because data URIs cannot read CSS variables, `styles.css` implements it with `mask-image` over a `background-color: var(--c-border)` so it follows the theme. Height 12px, `margin-block: var(--sp-6)`.

### C. Spoked wheel mark (logo and status icon)
`viewBox="0 0 32 32"`: outer circle r=14, inner hub r=3, 8 spokes from r=3 to r=14 (45deg steps), stroke-width 1.5. Used at 28px in the header next to the wordmark (decorative, the text is the name), at 16px inside empty states, and as a large faint watermark (`opacity .08`, 320px) behind the booking page heading.

### D (optional). Service line icons
40x40, stroke 1.75: wrench (quick fix), gear with 8 teeth (full service), wheel with crossing spokes (wheel building), lightning bolt inside a wheel (e-bike), saddle with a ruler line (fitting). Keep consistent stroke and round caps.

## 9. Class inventory provided by `styles.css`

Layout: `.container`, `.container--narrow`, `.section`, `.stack` (vertical flow gap via `--stack-gap`), `.cluster` (wrap row with gap), `.u-grid-auto`.
Type: `.u-label`, `.u-mono`, `.u-price`, `.u-muted`, `.u-lead`, `.u-prose`, `.u-center`.
Components: `.btn` (+ `--primary|--secondary|--ghost|--sm|--block`), `.field`, `.field__label`, `.field__hint`, `.field__error`, `.field__req`, `.check` (checkbox/radio row), `.input`, `.select`, `.textarea`, `.card`, `.card--link`, `.card__rule`, `.badge` (+ `--open|--closed`), `.alert` (+ `--ok|--error`, `.alert__title`), `.faq`, `.faq__body`, `.table` (+ `.num` cells), `.table-scroll`, `.chain`, `.dim-rule` (dimension-line heading underline), `.u-grid-bg`.
A11y: `.visually-hidden`, `.skip-link`.
