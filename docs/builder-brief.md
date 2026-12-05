# Page builder brief (from the lead)

Read first: `docs/brief.md`, `docs/plan.md` (your page's section + acceptance criteria), `docs/design.md`, `docs/foundation.md`.

## Quality bar: the user asked for a UI that looks modern and good
- Each page must look designed, not like a styled document: a clear visual hierarchy, generous but consistent spacing (use the spacing tokens), strong headings, layout that uses the width on desktop (grids, asymmetric splits) and stacks cleanly on phones.
- Use the job-sheet / technical-drawing direction from design.md with intent: line-drawn SVG illustrations, mono labels for specs and prices, the chain divider, hard offset shadows. One accent colour; don't add new colours outside the tokens.
- Subtle motion only (hover lift, focus, a gentle reveal) and none under `prefers-reduced-motion`.
- Polish both themes (light and dark follow the system) and widths 320, 390, 768, 1280, 1600.
- Real content only (from plan.md), no lorem ipsum, no stock photos.

## Rules
- Touch ONLY the files the plan assigns to you (your `src/app/pages/<page>/` folder). If you need a change in `shared/`, `core/`, `data/` or `styles.css`, don't make it: put the request in your final report.
- Angular 22: standalone, OnPush, signals, `inject()`, new control flow, `input()`. No `new Date()` in components (use the CLOCK helpers).
- Accessibility: one h1, logical headings, labels, visible focus, no information by colour alone, 44px touch targets.
- Write Vitest specs for your page's logic and rendering. `npx ng test --watch=false` and `npx ng build` must pass when you finish (other builders work in parallel, so if a failure is clearly in another builder's folder, ignore it and mention it).
- Look at your page: a dev server is already running at http://localhost:4340 (do not start another or stop it). Open your OWN new browser tab (tabs_create, then navigate) so you don't disturb others, take screenshots at phone (390) and desktop (1280) widths in light and dark (resize_window with colorScheme), fix what looks off, then reset the window to the desktop preset and close your tab.
- Final reply: short summary, screenshots you checked, any requests for shared files.
