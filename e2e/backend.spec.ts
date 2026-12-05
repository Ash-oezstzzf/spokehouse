import { Page, expect, test } from '@playwright/test';
import {
  axeViolations,
  expectNoHorizontalScroll,
  fillValidBooking,
  fixClock,
  scheme,
} from './helpers';

/**
 * Connected mode against the dev-only mock backend (project "mock": development build, opted in per
 * tab with ?mockBackend=1). The mock keeps its data in memory, so a full page load starts from the
 * seed again; flows that must see earlier changes navigate inside the app (spaNavigate).
 *
 * Mock accounts and tokens come from src/app/core/supabase/dev-mock-client.ts.
 */
const STAFF = { email: 'staff@spokehouse.example', password: 'mock-staff-pass' };
const CUSTOMER = { email: 'customer@spokehouse.example', password: 'mock-customer-pass' };
const TRACK_TOKEN = 'd3e0c0ffee'.padEnd(64, '0'); // Ana Silva, SH-7K3QF9, in progress
const TOM_TOKEN = '1'.repeat(64); // Tom Okafor, received

test.beforeEach(async ({ page }) => {
  await fixClock(page);
});

/** Opens a path with the mock switched on for this tab. */
async function open(page: Page, path: string): Promise<void> {
  await page.goto(`${path}${path.includes('?') ? '&' : '?'}mockBackend=1`);
}

/** Client-side navigation (keeps the in-memory mock data, like clicking a router link). */
async function spaNavigate(
  page: Page,
  path: string,
  expectUrl = new RegExp(`${path}$`),
): Promise<void> {
  await page.evaluate((p) => {
    history.pushState(null, '', p);
    dispatchEvent(new PopStateEvent('popstate', { state: null }));
  }, path);
  await expect(page).toHaveURL(expectUrl);
}

async function signIn(page: Page, who = STAFF): Promise<void> {
  await page.locator('#staff-email').fill(who.email);
  await page.locator('#staff-password').fill(who.password);
  await page.getByRole('button', { name: /^Sign in/ }).click();
}

async function signInAsStaff(page: Page): Promise<void> {
  await open(page, '/staff');
  await expect(page).toHaveURL(/\/staff\/sign-in\?returnUrl=%2Fstaff$/);
  await signIn(page);
  await expect(page).toHaveURL(/\/staff$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Repair queue' })).toBeVisible();
}

test('booking is stored: reference and tracking link instead of mailto', async ({ page }) => {
  await open(page, '/booking');
  await expect(page.getByRole('note')).toHaveCount(0); // no demo notice
  await fillValidBooking(page, 'Ana Silva');
  await page.getByRole('button', { name: /Send request/ }).click();
  await expect(
    page.getByRole('heading', { name: "Thanks, Ana Silva – we've received your request." }),
  ).toBeFocused();
  await expect(page.locator('.done__ref')).toHaveText(/^Your reference: SH-[A-HJ-NP-Z2-9]{6}$/);
  const link = page.getByTestId('tracking-link');
  await expect(link).toHaveAttribute('href', /\/track\/[0-9a-f]{64}$/);
  await expect(page.getByRole('link', { name: /Send by email/ })).toHaveCount(0);

  // The new booking is trackable (in-app navigation keeps the mock's memory).
  const href = (await link.getAttribute('href'))!;
  await spaNavigate(page, new URL(href).pathname);
  await expect(page.getByTestId('status-text')).toContainText('Received');
});

test('tracking page: status as text, steps, note and history', async ({ page }) => {
  await open(page, `/track/${TRACK_TOKEN}`);
  await expect(page).toHaveTitle('Track your repair · Spokehouse');
  await expect(page.getByTestId('reference')).toContainText('SH-7K3QF9');
  await expect(page.getByTestId('status-text')).toContainText('In progress');
  await expect(page.locator('.stepper [aria-current="step"]')).toContainText('In progress');
  await expect(page.getByTestId('customer-note')).toHaveText(
    'Chain and cassette are worn; we will call before fitting new ones.',
  );
  await expect(page.locator('.history__item')).toHaveCount(3);
  // The customer's personal details are never on the tracking page.
  await expect(page.locator('main')).not.toContainText('ana@example.com');
});

test('tracking page: unknown and malformed tokens show "not found"', async ({ page }) => {
  await open(page, `/track/${'f'.repeat(64)}`);
  await expect(page.getByRole('heading', { name: "We couldn't find that booking" })).toBeVisible();
  await open(page, '/track/not-a-token');
  await expect(page.getByRole('heading', { name: "We couldn't find that booking" })).toBeVisible();
});

test('staff guard: wrong password, then a customer account is refused', async ({ page }) => {
  await open(page, '/staff');
  await expect(page).toHaveURL(/\/staff\/sign-in\?returnUrl=%2Fstaff$/);
  await signIn(page, { email: STAFF.email, password: 'wrong-password' });
  await expect(page.getByTestId('signin-error')).toContainText(
    "That email and password don't match",
  );
  await signIn(page, CUSTOMER);
  await expect(page.getByRole('alert')).toContainText("This account doesn't have staff access.");
  await expect(page).not.toHaveURL(/\/staff$/);
});

test('staff: status follows the allowed transitions, note reaches the tracking page', async ({
  page,
}) => {
  await signInAsStaff(page);
  await page.getByRole('button', { name: /Tom Okafor/ }).click();
  const detail = page.locator('article.detail');
  const moveTo = detail.locator('.detail__actions');
  await expect(detail.getByTestId('detail-status')).toHaveText('Received');
  await expect(moveTo.getByRole('button')).toHaveText([/Confirmed/, /Cancelled/]);

  await moveTo.getByRole('button', { name: /Confirmed/ }).click();
  await expect(detail.getByTestId('detail-status')).toHaveText('Confirmed');
  await expect(detail).toContainText('Status changed to Confirmed.');
  await expect(moveTo.getByRole('button')).toHaveText([/In progress/, /Cancelled/]);

  await detail.getByLabel('Note for the customer').fill('Drop it off any time after 13:30.');
  await expect(detail.locator('#detail-note-count')).toContainText('33 of 500');
  await detail.getByRole('button', { name: 'Save note' }).click();
  await expect(detail).toContainText('Saved.');

  // The customer sees the new status and note.
  await spaNavigate(page, `/track/${TOM_TOKEN}`);
  await expect(page.getByTestId('status-text')).toContainText('Confirmed');
  await expect(page.getByTestId('customer-note')).toHaveText('Drop it off any time after 13:30.');

  // Walk the rest of the path; a collected booking is final.
  await spaNavigate(page, '/staff');
  await page.getByRole('button', { name: /Tom Okafor/ }).click();
  for (const next of ['In progress', 'Ready for pickup', 'Collected']) {
    await moveTo.getByRole('button', { name: new RegExp(next) }).click();
    await expect(detail.getByTestId('detail-status')).toHaveText(next);
  }
  await expect(moveTo.getByRole('button')).toHaveCount(0);
  await expect(moveTo).toContainText('This booking is closed; no further status changes.');
});

test('staff: bike availability shows on the public bikes page', async ({ page }) => {
  await signInAsStaff(page);
  await page.getByRole('tab', { name: 'Refurbished bikes' }).click();
  await page.getByLabel('Status of The Foundry').selectOption('sold');
  await expect(page.locator('.bike').filter({ hasText: 'The Foundry' })).toContainText('Saved');
  await page.getByLabel('Status of The Towpath').selectOption('available');
  await expect(page.locator('.bike').filter({ hasText: 'The Towpath' })).toContainText('Saved');

  await spaNavigate(page, '/bikes');
  const cards = page.locator('app-bike-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.filter({ hasText: 'The Foundry' })).toHaveCount(0);
  await expect(cards.filter({ hasText: 'The Towpath' })).toContainText('Available');
  await expect(
    cards
      .filter({ hasText: 'The Towpath' })
      .locator('a[href="/booking?service=test-ride&bike=canal"]'),
  ).toHaveCount(1);
});

test('staff: sign out returns to sign-in and /staff is guarded again', async ({ page }) => {
  await signInAsStaff(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/staff\/sign-in$/);
  await spaNavigate(page, '/staff', /\/staff\/sign-in\?returnUrl=%2Fstaff$/);
});

test('connected mode still talks to nobody but the site itself (mock)', async ({
  page,
  baseURL,
}) => {
  const foreign: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(baseURL!) && !r.url().startsWith('data:')) foreign.push(r.url());
  });
  await signInAsStaff(page);
  await spaNavigate(page, `/track/${TRACK_TOKEN}`);
  await expect(page.getByTestId('status-text')).toBeVisible();
  expect(foreign).toEqual([]);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`axe WCAG 2.2 AA on tracking, sign-in and staff pages in ${colorScheme}`, async ({
    page,
  }) => {
    await scheme(page, colorScheme);
    await open(page, `/track/${TRACK_TOKEN}`);
    await expect(page.getByTestId('status-text')).toBeVisible();
    expect(await axeViolations(page), 'track').toEqual([]);

    await open(page, '/staff');
    await expect(page.locator('#staff-email')).toBeVisible();
    expect(await axeViolations(page), 'sign-in').toEqual([]);

    await signIn(page);
    await page.getByRole('button', { name: /Tom Okafor/ }).click();
    await expect(page.getByTestId('detail-status')).toBeVisible();
    expect(await axeViolations(page), 'queue').toEqual([]);

    await page.getByRole('tab', { name: 'Refurbished bikes' }).click();
    await expect(page.getByLabel('Status of The Foundry')).toBeVisible();
    expect(await axeViolations(page), 'bikes').toEqual([]);
  });
}

test('tracking and staff pages fit 320 px without horizontal scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, `/track/${TRACK_TOKEN}`);
  await expect(page.getByTestId('status-text')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await open(page, '/staff');
  await expect(page.locator('#staff-email')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await signIn(page);
  await page.getByRole('button', { name: /Tom Okafor/ }).click();
  await expect(page.getByTestId('detail-status')).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.getByRole('tab', { name: 'Refurbished bikes' }).click();
  await expect(page.getByLabel('Status of The Foundry')).toBeVisible();
  await expectNoHorizontalScroll(page);
});
