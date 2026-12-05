import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CLOCK } from '../../core/clock';
import { NETWORK_ERROR } from '../../core/supabase/fake-supabase';
import { fakeWithUsers, provideDemoMode, provideFakeSupabase } from '../../core/supabase/testing';
import { BookingRequest } from '../../data/models';
import BookingPage from './booking';
import { BOOKING_ERRORS } from './booking.content';
import { BOOKING_SUBMITTER, BookingSubmitError, DemoBookingSubmitter } from './booking-submitter';
import { SupabaseBookingSubmitter, toSubmitError } from './supabase-booking-submitter';

const REQUEST: BookingRequest = {
  name: 'Ana Silva',
  email: 'ana@example.com',
  phone: '',
  service: 'full-service',
  bikeType: 'road',
  date: '2026-12-15',
  slot: 'morning',
  message: 'Rear brake squeaks when wet.',
  consent: true,
};

describe('toSubmitError', () => {
  it('maps field errors onto the form field and its existing message', () => {
    const e = toSubmitError({ kind: 'field', field: 'date', rule: 'dateClosed' });
    expect(e.field).toBe('date');
    expect(e.errorKey).toBe('dateClosed');
    expect(e.message).toBe(BOOKING_ERRORS.date.dateClosed);
    expect(toSubmitError({ kind: 'field', field: 'slot', rule: 'saturdayMorning' }).message).toBe(
      BOOKING_ERRORS.slot.saturdayMorning,
    );
  });

  it('maps the non-field errors to their messages', () => {
    expect(toSubmitError({ kind: 'bike' }).message).toContain('no longer available');
    expect(toSubmitError({ kind: 'rate-limited' }).message).toContain('020 7946 0321');
    expect(toSubmitError({ kind: 'busy' }).message).toContain('a lot of requests');
    const network = toSubmitError({ kind: 'network' });
    expect(network.field).toBeUndefined();
    expect(network.message).toContain('still in the form');
  });
});

describe('BOOKING_SUBMITTER default', () => {
  it('is the demo submitter when no project is configured', () => {
    TestBed.configureTestingModule({ providers: provideDemoMode });
    expect(TestBed.inject(BOOKING_SUBMITTER)).toBeInstanceOf(DemoBookingSubmitter);
  });

  it('is the Supabase submitter when a project is configured', () => {
    TestBed.configureTestingModule({ providers: provideFakeSupabase(fakeWithUsers()) });
    const submitter = TestBed.inject(BOOKING_SUBMITTER);
    expect(submitter).toBeInstanceOf(SupabaseBookingSubmitter);
    expect(submitter.mode).toBe('live');
  });
});

describe('SupabaseBookingSubmitter', () => {
  it('returns the stored reference and a tracking URL under the base href', async () => {
    const fake = fakeWithUsers();
    TestBed.configureTestingModule({ providers: provideFakeSupabase(fake) });
    const result = await TestBed.inject(BOOKING_SUBMITTER).submit(REQUEST);
    expect(result.kind).toBe('stored');
    if (result.kind !== 'stored') return;
    expect(result.reference).toMatch(/^SH-/);
    expect(result.trackingUrl).toBe(new URL(`track/${fake.bookings[0].token}`, document.baseURI).href);
  });

  it('rejects with a readable error when the project is paused / unreachable', async () => {
    const fake = fakeWithUsers();
    fake.failure = NETWORK_ERROR;
    TestBed.configureTestingModule({ providers: provideFakeSupabase(fake) });
    const err = await TestBed.inject(BOOKING_SUBMITTER).submit(REQUEST).catch((e) => e);
    expect(err).toBeInstanceOf(BookingSubmitError);
    expect(err.message).toContain("couldn't reach our booking system");
  });
});

// --- Booking page in live mode -------------------------------------------------

async function setupPage(fake = fakeWithUsers()) {
  TestBed.configureTestingModule({
    imports: [BookingPage],
    providers: [
      provideRouter([]),
      { provide: CLOCK, useValue: () => new Date('2026-12-08T10:00:00Z') },
      ...provideFakeSupabase(fake),
    ],
  });
  const fixture = TestBed.createComponent(BookingPage);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  return { fixture, el, fake };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
  input.dispatchEvent(new Event('blur'));
}

async function fillAndSubmit(fixture: ComponentFixture<BookingPage>, el: HTMLElement): Promise<void> {
  type(el, '#booking-name', 'Ana Silva');
  type(el, '#booking-email', 'ana@example.com');
  type(el, '#booking-service', 'full-service');
  type(el, '#booking-bikeType', 'road');
  type(el, '#booking-date', '2026-12-15');
  type(el, '#booking-message', 'Rear brake squeaks when wet.');
  el.querySelector<HTMLInputElement>('#booking-consent')!.click();
  await fixture.whenStable();
  el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
  for (let i = 0; i < 4; i++) await fixture.whenStable();
}

describe('BookingPage (live mode)', () => {
  afterEach(() => document.body.replaceChildren());

  it('hides the demo notice and labels the button "Send request"', async () => {
    const { el } = await setupPage();
    expect(el.querySelector('.notice')).toBeNull();
    expect(el.querySelector('button[type=submit]')!.textContent).toContain('Send request');
  });

  it('shows the reference and the tracking link after a stored request', async () => {
    const { fixture, el, fake } = await setupPage();
    await fillAndSubmit(fixture, el);
    expect(el.textContent).toContain("we've received your request");
    expect(el.textContent).toContain(`Your reference: ${fake.bookings[0].reference}`);
    const link = el.querySelector<HTMLAnchorElement>('[data-testid=tracking-link]')!;
    expect(link.getAttribute('href')).toContain(`track/${fake.bookings[0].token}`);
    expect(el.querySelector('a[href^="mailto:hello@spokehouse.example?subject"]')).toBeNull();
  });

  it('puts a server field error on the right control and keeps the form', async () => {
    const fake = fakeWithUsers();
    fake.rpcErrors['create_booking'] = { message: 'invalid:date:closed', code: '22023' };
    const { fixture, el } = await setupPage(fake);
    await fillAndSubmit(fixture, el);
    expect(el.querySelector('form')).not.toBeNull();
    expect(el.querySelector('#booking-date-error')!.textContent).toContain(BOOKING_ERRORS.date.dateClosed);
    expect(el.querySelector('#booking-date')!.getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('.summary')!.textContent).toContain(BOOKING_ERRORS.date.dateClosed);
  });

  it('paused project: clear message, values kept, phone and email offered', async () => {
    const fake = fakeWithUsers();
    fake.failure = NETWORK_ERROR;
    const { fixture, el } = await setupPage(fake);
    await fillAndSubmit(fixture, el);
    const alert = el.querySelector('[role=alert]')!;
    expect(alert.textContent).toContain("couldn't reach our booking system");
    expect(alert.querySelector('a[href^="tel:"]')).not.toBeNull();
    expect(alert.querySelector('a[href^="mailto:"]')).not.toBeNull();
    expect(el.querySelector<HTMLInputElement>('#booking-name')!.value).toBe('Ana Silva');
  });

  it('rate limit shows the call-us message', async () => {
    const fake = fakeWithUsers();
    fake.rpcErrors['create_booking'] = { message: 'rate_limited', code: 'P0001' };
    const { fixture, el } = await setupPage(fake);
    await fillAndSubmit(fixture, el);
    expect(el.querySelector('[role=alert]')!.textContent).toContain('3 requests today');
  });
});
