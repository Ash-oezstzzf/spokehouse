import { Page, expect, test } from '@playwright/test';
import { fillValidBooking, fixClock } from './helpers';

// Demo mode (production build): the form checks the request and offers a mailto link.

test.beforeEach(async ({ page }) => {
  await fixClock(page);
  await page.goto('/booking');
});

const field = (page: Page, label: string | RegExp) => page.getByLabel(label);
const errorOf = (page: Page, name: string) => page.locator(`#booking-${name}-error`);

test('demo notice is visible before any interaction (B1)', async ({ page }) => {
  await expect(page.getByRole('note')).toContainText("The form doesn't send anything");
  await expect(page.getByRole('button', { name: /Check request/ })).toBeVisible();
});

test('empty submit: focused error summary with 7 problems, links focus the fields (B2)', async ({
  page,
}) => {
  await page.getByRole('button', { name: /Check request/ }).click();
  const summary = page.locator('.summary[tabindex="-1"]');
  await expect(summary).toBeFocused();
  await expect(summary.getByRole('heading')).toHaveText('There are 7 problems with your request');
  await expect(summary.getByRole('link')).toHaveCount(7);
  await summary.getByRole('link', { name: /valid email address/ }).click();
  await expect(field(page, 'Email address')).toBeFocused();
  await summary.getByRole('link', { name: /Tick the box/ }).click();
  await expect(page.locator('#booking-consent')).toBeFocused();
  await expect(page.getByRole('heading', { name: /your request is complete/ })).toHaveCount(0);
});

test('errors appear after blur, with aria-invalid and aria-describedby (B3)', async ({ page }) => {
  const name = field(page, 'Your name');
  await name.fill('A');
  await expect(errorOf(page, 'name')).toHaveCount(0);
  await name.blur();
  await expect(errorOf(page, 'name')).toHaveText('Error: Enter your name (at least 2 characters).');
  await expect(name).toHaveAttribute('aria-invalid', 'true');
  await expect(name).toHaveAttribute('aria-describedby', /booking-name-error/);
  await name.fill('Al');
  await expect(errorOf(page, 'name')).toHaveCount(0);
  await expect(name).not.toHaveAttribute('aria-invalid', /.*/);

  const email = field(page, 'Email address');
  await email.fill('ana@example');
  await email.blur();
  await expect(errorOf(page, 'email')).toContainText(
    'Enter a valid email address, like name@example.com.',
  );
});

test('date rules: today, past, Sunday, Monday, too far rejected; next open day accepted (B4)', async ({
  page,
}) => {
  const date = field(page, 'Preferred drop-off day');
  const cases: [string, string][] = [
    ['2026-12-08', 'Choose a day from tomorrow onwards.'],
    ['2026-12-01', 'Choose a day from tomorrow onwards.'],
    ['2026-12-13', "We're closed on Sundays and Mondays – choose Tuesday to Saturday."],
    ['2026-12-14', "We're closed on Sundays and Mondays – choose Tuesday to Saturday."],
    ['2027-02-09', 'Choose a day within the next 60 days.'],
  ];
  for (const [value, message] of cases) {
    await date.fill(value);
    await date.blur();
    await expect(errorOf(page, 'date'), value).toContainText(message);
    await expect(date).toHaveAttribute('aria-invalid', 'true');
  }
  await date.fill('2026-12-09');
  await date.blur();
  await expect(errorOf(page, 'date')).toHaveCount(0);
  await expect(page.getByText('Picked: Wednesday 9 December 2026')).toBeVisible();
});

test('Saturday afternoon is rejected (B5)', async ({ page }) => {
  await fillValidBooking(page);
  await field(page, 'Preferred drop-off day').fill('2026-12-12');
  await field(page, 'Afternoon (13:30–18:30)').check();
  await page.getByRole('button', { name: /Check request/ }).click();
  await expect(page.locator('.summary[tabindex="-1"]')).toContainText(
    'There is 1 problem with your request',
  );
  await expect(errorOf(page, 'slot')).toContainText(
    'On Saturdays we only take bikes in the morning.',
  );
  await field(page, 'Morning (opening–12:00)').check();
  await page.getByRole('button', { name: /Check request/ }).click();
  await expect(page.getByRole('heading', { name: /your request is complete/ })).toBeVisible();
});

test('phone: empty and UK formats valid, letters invalid (B6)', async ({ page }) => {
  const phone = field(page, 'Phone number (optional)');
  for (const [value, ok] of [
    ['abc', false],
    ['07700 900123', true],
    ['+44 20 7946 0321', true],
    ['', true],
  ] as const) {
    await phone.fill(value);
    await phone.blur();
    if (ok) await expect(errorOf(page, 'phone'), value).toHaveCount(0);
    else await expect(errorOf(page, 'phone'), value).toContainText('like 07700 900123');
  }
});

test('message counter updates and is announced near the limit (B7)', async ({ page }) => {
  const message = field(page, "What's wrong with your bike?");
  await message.fill('Squeaky');
  await expect(page.locator('#booking-message-count')).toHaveText('7 of 1000 characters');
  await expect(page.getByTestId('counter-live')).toHaveText('');
  await message.fill('x'.repeat(950));
  await expect(page.getByTestId('counter-live')).toHaveText('950 of 1000 characters');
});

test('labels, fieldset and required markers (B8)', async ({ page }) => {
  for (const id of [
    'name',
    'email',
    'phone',
    'service',
    'bikeType',
    'date',
    'message',
    'consent',
  ]) {
    await expect(page.locator(`label[for="booking-${id}"]`)).toBeVisible();
  }
  await expect(page.locator('fieldset legend')).toContainText('Drop-off time');
  await expect(page.locator('fieldset input[type="radio"]')).toHaveCount(2);
  for (const id of ['name', 'email', 'service', 'bikeType', 'date', 'message', 'consent']) {
    await expect(page.locator(`#booking-${id}`)).toHaveAttribute('required', '');
  }
  await expect(page.locator('#booking-phone')).not.toHaveAttribute('required', /.*/);
});

test('valid submit: confirmation with focus, summary and mailto; New request resets (B9–B11)', async ({
  page,
}) => {
  const requests: string[] = [];
  await fillValidBooking(page, 'Ana Silva');
  page.on('request', (r) => requests.push(r.url()));
  await page.getByRole('button', { name: /Check request/ }).click();

  const heading = page.getByRole('heading', {
    name: 'Thanks, Ana Silva – your request is complete.',
  });
  await expect(heading).toBeFocused();
  const summary = page.locator('.done__summary');
  for (const text of [
    'Ana Silva',
    'ana@example.com',
    '07700 900123',
    'Basic service',
    'Town / everyday bike',
    'Wednesday 9 December 2026',
    'Afternoon (13:30–18:30)',
    'Rear brake squeaks & the chain slips.',
  ]) {
    await expect(summary).toContainText(text);
  }
  expect(requests, 'no network request on submit (B10)').toEqual([]);

  const mail = page.getByRole('link', { name: /Send by email/ });
  const href = (await mail.getAttribute('href'))!;
  expect(href).toMatch(/^mailto:hello@spokehouse\.example\?subject=[^&]+&body=/);
  const url = new URL(href);
  expect(url.searchParams.get('subject')).toBe('Repair request: Basic service');
  const body = url.searchParams.get('body')!;
  for (const text of [
    'Ana Silva',
    'ana@example.com',
    'Wednesday 9 December 2026',
    'squeaks & the chain',
  ]) {
    expect(body).toContain(text);
  }
  expect(href).not.toContain(' ');
  expect(href).toContain('%26'); // "&" in the message is encoded

  await page.getByRole('button', { name: 'New request' }).click();
  await expect(field(page, 'Your name')).toBeFocused();
  await expect(field(page, 'Your name')).toHaveValue('');
  await expect(field(page, 'Email address')).toHaveValue('');
  await expect(page.locator('.field__error')).toHaveCount(0);
});

test('prefill from ?service and ?bike; unknown ids ignored (B12)', async ({ page }) => {
  await page.goto('/booking?service=full-service');
  await expect(field(page, 'Service')).toHaveValue('full-service');
  await page.goto('/booking?service=teleport');
  await expect(field(page, 'Service')).toHaveValue('');
  await page.goto('/booking?service=test-ride&bike=millrace');
  await expect(field(page, 'Service')).toHaveValue('test-ride');
  await expect(field(page, "What's wrong with your bike?")).toHaveValue('Test ride: The Millrace');
});
