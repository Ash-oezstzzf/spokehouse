import { defineConfig, devices } from '@playwright/test';

/**
 * Two builds, each served by a tiny static server (scripts/serve-dist.mjs):
 *
 * - "demo": the production build (`ng build`, dist/spokehouse) on port 4350. This is what visitors
 *   get: `environment.supabase` is null, so the site runs in demo mode and must never touch the network.
 * - "mock": a development build (`ng build -c development --output-path dist/spokehouse-dev`) on
 *   port 4351. Production builds strip the dev-only mock backend (it is behind `ngDevMode`), so the
 *   connected-mode flows (booking with a reference, tracking, staff) run against the dev build with
 *   `?mockBackend=1`. A static dev build is steadier in CI than `ng serve` (no file watcher, no HMR).
 *
 * Build both first: npm run build:e2e
 */
const ci = !!process.env['CI'];
// Locally, use the installed Edge so no browser download is needed; CI installs Chromium.
const browser = { ...devices['Desktop Chrome'], ...(ci ? {} : { channel: 'msedge' }) };

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: ci ? 'github' : 'list',
  use: {
    trace: 'retain-on-failure',
    // London time, so "open now" and the booking date rules match what a visitor in Millbrook sees.
    timezoneId: 'Europe/London',
    locale: 'en-GB',
  },
  projects: [
    {
      name: 'demo',
      testIgnore: /backend\.spec\.ts/,
      use: { ...browser, baseURL: 'http://127.0.0.1:4350' },
    },
    {
      name: 'mock',
      testMatch: /backend\.spec\.ts/,
      use: { ...browser, baseURL: 'http://127.0.0.1:4351' },
    },
  ],
  webServer: [
    {
      command: 'node scripts/serve-dist.mjs dist/spokehouse/browser 4350',
      url: 'http://127.0.0.1:4350',
      reuseExistingServer: !ci,
    },
    {
      command: 'node scripts/serve-dist.mjs dist/spokehouse-dev/browser 4351',
      url: 'http://127.0.0.1:4351',
      reuseExistingServer: !ci,
    },
  ],
});
