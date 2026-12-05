import { expect, test } from '@playwright/test';
import {
  PAGES,
  axeViolations,
  expectNoHorizontalScroll,
  fillValidBooking,
  fixClock,
  scheme,
} from './helpers';

test.beforeEach(async ({ page }) => {
  await fixClock(page);
});

test.describe('every page', () => {
  for (const p of PAGES) {
    test(`${p.path}: title, one H1, lang, footer (G3, G5, G6)`, async ({ page }) => {
      await page.goto(p.path);
      await expect(page).toHaveTitle(p.title);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText(p.h1);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
      const footer = page.locator('footer');
      await expect(footer).toContainText(
        'Spokehouse is a fictional business; this is a demo site.',
      );
      await expect(footer.locator('a[href="tel:+442079460321"]')).toHaveCount(1);
      await expect(footer.locator('a[href="mailto:hello@spokehouse.example"]')).toHaveCount(1);
      // Demo mode: no staff link anywhere.
      await expect(page.getByRole('link', { name: 'Staff', exact: true })).toHaveCount(0);
    });

    for (const colorScheme of ['light', 'dark'] as const) {
      test(`${p.path}: axe WCAG 2.2 AA in ${colorScheme} (G8)`, async ({ page }) => {
        await scheme(page, colorScheme);
        await page.goto(p.path);
        await expect(page.locator('h1')).toBeVisible();
        expect(await axeViolations(page)).toEqual([]);
      });
    }

    test(`${p.path}: no horizontal scrolling at 320 px (G9)`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.goto(p.path);
      await expect(page.locator('h1')).toBeVisible();
      await expectNoHorizontalScroll(page);
    });
  }
});

test('nav links change the page, title, aria-current and move focus to main (G3, G6)', async ({
  page,
}) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const steps = [
    { name: 'Services & prices', url: /\/services$/, title: 'Services & prices · Spokehouse' },
    { name: 'Refurbished bikes', url: /\/bikes$/, title: 'Refurbished bikes · Spokehouse' },
    { name: 'About & visit', url: /\/visit$/, title: 'About & visit · Spokehouse' },
    { name: 'Book a repair', url: /\/booking$/, title: 'Book a repair · Spokehouse' },
    { name: 'Home', url: /\/$/, title: 'Spokehouse Cycle Repair · Millbrook' },
  ];
  for (const s of steps) {
    const link = nav.getByRole('link', { name: s.name, exact: true });
    await link.click();
    await expect(page).toHaveURL(s.url);
    await expect(page).toHaveTitle(s.title);
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('main')).toBeFocused();
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  }
});

test('skip link is the first tab stop and moves focus to main (G6, G7)', async ({ page }) => {
  await page.goto('/services');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
});

test('home: hero, popular services, teaser and hours (H1–H5)', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).toContainText('14 Foundry Lane, Millbrook');
  // Tue 10:00 London (fixed clock) → open until 18:30.
  await expect(page.getByText('Open now · until 18:30').first()).toBeVisible();
  await expect(
    page.locator('main').getByRole('link', { name: 'Request a repair' }).first(),
  ).toHaveAttribute('href', '/booking');
  await expect(page.locator('main')).toContainText('4 available right now');
});

test('mobile menu: opens, Esc closes and returns focus, a link navigates and closes it (G7)', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Menu' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav.getByRole('link', { name: 'Refurbished bikes' })).toBeHidden();

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('link', { name: 'Refurbished bikes' })).toBeVisible();
  await nav.getByRole('link', { name: 'Refurbished bikes' }).focus();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();

  await toggle.click();
  await nav.getByRole('link', { name: 'About & visit' }).click();
  await expect(page).toHaveURL(/\/visit$/);
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(nav.getByRole('link', { name: 'About & visit' })).toBeHidden();
});

test('deep links load directly; unknown paths show the 404 page with working links (N1, N2)', async ({
  page,
}) => {
  await page.goto('/bikes');
  await expect(page.locator('h1')).toHaveText('Refurbished bikes');

  await page.goto('/wheelie');
  await expect(page).toHaveTitle('Page not found · Spokehouse');
  await expect(page.locator('header')).toBeVisible();
  await expect(page.locator('footer')).toBeVisible();
  await page.locator('main').getByRole('link', { name: 'Services & prices' }).click();
  await expect(page).toHaveURL(/\/services$/);
  await page.goto('/does/not/exist');
  await page
    .locator('main')
    .getByRole('link', { name: /Back to home/ })
    .click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('h1')).toHaveText("Broken bike? We'll get you rolling again.");
});

test('/visit#directions scrolls the directions section into view below the sticky header', async ({
  page,
}) => {
  await page.goto('/visit#directions');
  const heading = page.getByRole('heading', { name: 'How to get here' });
  await expect(heading).toBeInViewport();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  // Not hidden behind the sticky header.
  const headerBottom = await page
    .getByRole('banner')
    .evaluate((h) => h.getBoundingClientRect().bottom);
  const headingTop = await heading.evaluate((h) => h.getBoundingClientRect().top);
  expect(headingTop).toBeGreaterThanOrEqual(headerBottom);
});

test('visit page: address, hours with today, map, directions (V1–V7)', async ({ page }) => {
  await page.goto('/visit');
  const address = page.locator('main address');
  await expect(address).toContainText('14 Foundry Lane');
  await expect(address).toContainText('Millbrook');
  await expect(address.locator('a[href="tel:+442079460321"]')).toHaveCount(1);
  await expect(address.locator('a[href="mailto:hello@spokehouse.example"]')).toHaveCount(1);
  const hours = page
    .locator('main table')
    .filter({ has: page.locator('caption') })
    .first();
  await expect(hours.locator('tbody tr')).toHaveCount(7);
  await expect(hours.locator('tbody tr').filter({ hasText: 'today' })).toContainText('Tuesday');
  await expect(
    page.getByRole('img', {
      name: 'Schematic map: Spokehouse on Foundry Lane, between the canal and Millbrook station.',
    }),
  ).toBeVisible();
  await expect(page.locator('main iframe')).toHaveCount(0);
  for (const word of ['By bus', 'By train', 'By bike', 'By car', 'made-up town']) {
    await expect(page.locator('#directions')).toContainText(word);
  }
  await expect(
    page
      .locator('main')
      .getByRole('link', { name: /Call us/ })
      .first(),
  ).toHaveAttribute('href', 'tel:+442079460321');
});

test('services: 8 services under 5 categories, FAQ closed, CTA preselects the booking (S1–S4)', async ({
  page,
}) => {
  await page.goto('/services');
  await expect(
    page
      .locator('main h2')
      .filter({ hasText: /^(Quick fixes|Servicing|Wheels|E-bike|Bike fitting)$/ }),
  ).toHaveText(['Quick fixes', 'Servicing', 'Wheels', 'E-bike', 'Bike fitting']);
  await expect(page.getByRole('link', { name: /Request this service/ })).toHaveCount(8);
  await expect(page.locator('main')).toContainText('from £95');
  const faq = page.locator('main details');
  await expect(faq).toHaveCount(6);
  for (const d of await faq.all()) await expect(d).not.toHaveAttribute('open', /.*/);
  await faq.first().locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(faq.first()).toHaveAttribute('open', '');

  await page.locator('a[href="/booking?service=full-service"]').first().click();
  await expect(page).toHaveURL(/\/booking\?service=full-service$/);
  await expect(page.getByLabel('Service')).toHaveValue('full-service');
});

test('bikes: 5 cards, Towpath reserved, CTA links (R1–R5)', async ({ page }) => {
  await page.goto('/bikes');
  const cards = page.locator('app-bike-card');
  await expect(cards).toHaveCount(5);
  await expect(page.locator('main img')).toHaveCount(0);
  const towpath = cards.filter({ hasText: 'The Towpath' });
  await expect(towpath).toContainText('Reserved');
  await expect(towpath).toContainText('£1,450');
  await expect(towpath.locator('a[href="/booking?service=other"]')).toHaveCount(1);
  const millrace = cards.filter({ hasText: 'The Millrace' });
  await millrace.locator('a[href="/booking?service=test-ride&bike=millrace"]').click();
  await expect(page.getByLabel('Service')).toHaveValue('test-ride');
  await expect(page.getByLabel("What's wrong with your bike?")).toHaveValue(
    'Test ride: The Millrace',
  );
});

test('demo mode: no request leaves the origin, no cookies, no storage (G2)', async ({
  page,
  context,
  baseURL,
}) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(baseURL!) && !url.startsWith('data:')) foreign.push(url);
  });
  for (const p of PAGES) {
    await page.goto(p.path);
    await expect(page.locator('h1')).toBeVisible();
  }
  // Submitting the demo booking sends nothing either.
  await page.goto('/booking');
  await fillValidBooking(page);
  await page.getByRole('button', { name: /Check request/ }).click();
  await expect(page.getByRole('heading', { name: /your request is complete/ })).toBeVisible();

  expect(foreign).toEqual([]);
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0);
});
