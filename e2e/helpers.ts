import AxeBuilder from '@axe-core/playwright';
import { Page, expect } from '@playwright/test';

/**
 * A fixed "now" for every test: Tuesday 8 December 2026, 10:00 in London (GMT in winter).
 * The workshop is open, and the booking date rules have known answers:
 * tomorrow = Wed 9 Dec, Saturday = 12 Dec, Sunday = 13 Dec, Monday = 14 Dec,
 * last allowed day = today + 60 = Sat 6 Feb 2027.
 */
export const NOW = new Date('2026-12-08T10:00:00Z');

export async function fixClock(page: Page): Promise<void> {
  // Only Date is faked; timers run normally, so Angular and the mock backend behave as usual.
  await page.clock.setFixedTime(NOW);
}

/** Every public page and its title (plan §2.1), plus the backend pages in demo mode. */
export const PAGES = [
  {
    path: '/',
    title: 'Spokehouse Cycle Repair · Millbrook',
    h1: "Broken bike? We'll get you rolling again.",
  },
  { path: '/services', title: 'Services & prices · Spokehouse', h1: 'Services & prices' },
  { path: '/booking', title: 'Book a repair · Spokehouse', h1: 'Book a repair' },
  { path: '/bikes', title: 'Refurbished bikes · Spokehouse', h1: 'Refurbished bikes' },
  { path: '/visit', title: 'About & visit · Spokehouse', h1: 'About & visit' },
  {
    path: '/wheelie',
    title: 'Page not found · Spokehouse',
    h1: 'This page has dropped its chain.',
  },
  {
    path: '/track/abc',
    title: 'Track your repair · Spokehouse',
    h1: "This demo isn't connected to a database",
  },
  { path: '/staff', title: 'Workshop · Spokehouse', h1: "The workshop area isn't connected" },
  { path: '/staff/sign-in', title: 'Staff sign-in · Spokehouse', h1: /isn't connected/ },
] as const;

/** axe-core with the WCAG 2.0/2.1/2.2 A and AA rules. Returns a readable list of violations. */
export async function axeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return results.violations.map(
    (v) => `${v.impact}: ${v.id} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`,
  );
}

/** Light or dark scheme, with reduced motion so colour transitions never catch axe mid-fade. */
export async function scheme(page: Page, colorScheme: 'light' | 'dark'): Promise<void> {
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
}

export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, 'horizontal overflow in px').toBeLessThanOrEqual(0);
}

/** Fills the booking form with a valid request (tomorrow = Wednesday 9 December 2026). */
export async function fillValidBooking(page: Page, name = 'Ana Silva'): Promise<void> {
  await page.getByLabel('Your name').fill(name);
  await page.getByLabel('Email address').fill('ana@example.com');
  await page.getByLabel('Phone number (optional)').fill('07700 900123');
  await page.getByLabel('Service').selectOption('basic-service');
  await page.getByLabel('Type of bike').selectOption('town');
  await page.getByLabel('Preferred drop-off day').fill('2026-12-09');
  await page.getByLabel('Afternoon (13:30–18:30)').check();
  await page
    .getByLabel("What's wrong with your bike?")
    .fill('Rear brake squeaks & the chain slips.');
  await page.getByLabel(/I'm happy for Spokehouse to contact me/).check();
}
