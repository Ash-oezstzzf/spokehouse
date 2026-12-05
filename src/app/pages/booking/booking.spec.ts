import { BookingRequest } from '../../data/models';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CLOCK } from '../../core/clock';
import BookingPage from './booking';
import { BOOKING_SUBMITTER, BookingSubmitter } from './booking-submitter';

// Tue 8 Dec 2026, 10:00 in London
const NOW = () => new Date('2026-12-08T10:00:00Z');

async function setup(
  inputs: { service?: string; bike?: string } = {},
  submitter?: BookingSubmitter,
): Promise<{ fixture: ComponentFixture<BookingPage>; el: HTMLElement }> {
  TestBed.configureTestingModule({
    imports: [BookingPage],
    providers: [
      provideRouter([]),
      { provide: CLOCK, useValue: NOW },
      ...(submitter ? [{ provide: BOOKING_SUBMITTER, useValue: submitter }] : []),
    ],
  });
  const fixture = TestBed.createComponent(BookingPage);
  if (inputs.service) fixture.componentRef.setInput('service', inputs.service);
  if (inputs.bike) fixture.componentRef.setInput('bike', inputs.bike);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  return { fixture, el };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
  input.dispatchEvent(new Event('blur'));
}

async function fillValid(fixture: ComponentFixture<BookingPage>, el: HTMLElement): Promise<void> {
  type(el, '#booking-name', '  Ana Silva ');
  type(el, '#booking-email', 'ana@example.com');
  type(el, '#booking-phone', '07700 900123');
  type(el, '#booking-service', 'full-service');
  type(el, '#booking-bikeType', 'road');
  type(el, '#booking-date', '2026-12-15');
  type(el, '#booking-message', 'Rear brake squeaks when wet.');
  el.querySelector<HTMLInputElement>('#booking-consent')!.click();
  await fixture.whenStable();
}

async function submit(fixture: ComponentFixture<BookingPage>, el: HTMLElement): Promise<void> {
  el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
  await fixture.whenStable();
  await fixture.whenStable();
}

describe('BookingPage', () => {
  afterEach(() => document.body.replaceChildren());

  it('renders one h1, the demo notice before the form, and labelled controls (B1, B8)', async () => {
    const { el } = await setup();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')!.textContent).toContain('Book a repair');
    const notice = el.querySelector('.notice')!;
    expect(notice.textContent).toContain("The form doesn't send anything");
    expect(notice.compareDocumentPosition(el.querySelector('form')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    for (const id of ['name', 'email', 'phone', 'service', 'bikeType', 'date', 'message', 'consent']) {
      expect(el.querySelector(`label[for="booking-${id}"]`), id).not.toBeNull();
    }
    expect(el.querySelector('fieldset legend')!.textContent).toContain('Drop-off time');
    expect(el.querySelectorAll('input[type=radio][required]').length).toBe(2);
    for (const id of ['name', 'email', 'service', 'bikeType', 'date', 'message', 'consent']) {
      expect(el.querySelector(`#booking-${id}`)!.hasAttribute('required'), id).toBe(true);
    }
    expect(el.querySelector('#booking-phone')!.hasAttribute('required')).toBe(false);
    expect(el.querySelector('#booking-date')!.getAttribute('min')).toBe('2026-12-09');
    expect(el.querySelector('#booking-date')!.getAttribute('max')).toBe('2027-02-06');
  });

  it('empty submit shows a focused summary with 7 problems and no confirmation (B2)', async () => {
    const { fixture, el } = await setup();
    await submit(fixture, el);
    const summary = el.querySelector<HTMLElement>('.summary')!;
    expect(summary.textContent).toContain('There are 7 problems with your request');
    expect(summary.querySelectorAll('li').length).toBe(7);
    expect(document.activeElement).toBe(summary);
    expect(el.querySelector('app-booking-confirmation')).toBeNull();

    const first = summary.querySelector<HTMLAnchorElement>('a')!;
    expect(first.textContent).toContain('Enter your name');
    first.click();
    expect(document.activeElement).toBe(el.querySelector('#booking-name'));
  });

  it('shows errors only after blur, with aria-invalid and aria-describedby (B3)', async () => {
    const { fixture, el } = await setup();
    const email = el.querySelector<HTMLInputElement>('#booking-email')!;
    email.value = 'nope';
    email.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(el.querySelector('#booking-email-error')).toBeNull();
    expect(email.getAttribute('aria-invalid')).toBeNull();

    email.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    const error = el.querySelector('#booking-email-error')!;
    expect(error.textContent).toContain('Error: Enter a valid email address, like name@example.com.');
    expect(email.getAttribute('aria-invalid')).toBe('true');
    expect(email.getAttribute('aria-describedby')).toContain('booking-email-error');
  });

  it('shows the error of a second field on blur, after another field was already touched (B3)', async () => {
    const { fixture, el } = await setup();
    type(el, '#booking-name', 'Al');
    const email = el.querySelector<HTMLInputElement>('#booking-email')!;
    email.value = 'ana@example';
    email.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(el.querySelector('#booking-email-error')).toBeNull();

    // Only the email control's touched state changes here; the group was touched already.
    email.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(el.querySelector('#booking-email-error')?.textContent).toContain('like name@example.com.');
  });

  it('rejects closed days and Saturday afternoons with the exact messages (B4, B5)', async () => {
    const { fixture, el } = await setup();
    type(el, '#booking-date', '2026-12-14');
    await fixture.whenStable();
    expect(el.querySelector('#booking-date-error')!.textContent).toContain(
      "We're closed on Sundays and Mondays – choose Tuesday to Saturday.",
    );

    type(el, '#booking-date', '2026-12-12');
    el.querySelector<HTMLInputElement>('#booking-slot-afternoon')!.click();
    await submit(fixture, el);
    expect(el.querySelector('#booking-date-error')).toBeNull();
    expect(el.querySelector('#booking-slot-error')!.textContent).toContain(
      'On Saturdays we only take bikes in the morning.',
    );
    expect(el.querySelector('#booking-slot-afternoon')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('updates the counter and announces it politely from 900 characters (B7)', async () => {
    const { fixture, el } = await setup();
    const live = el.querySelector('[data-testid=counter-live]')!;
    expect(live.getAttribute('aria-live')).toBe('polite');
    type(el, '#booking-message', 'Squeaky brakes');
    await fixture.whenStable();
    expect(el.querySelector('#booking-message-count')!.textContent!.trim()).toBe('14 of 1000 characters');
    expect(live.textContent!.trim()).toBe('');
    type(el, '#booking-message', 'x'.repeat(950));
    await fixture.whenStable();
    expect(live.textContent!.trim()).toBe('950 of 1000 characters');
  });

  it('valid submit shows the confirmation with every value and focuses its heading (B9, B10)', async () => {
    const { fixture, el } = await setup();
    await fillValid(fixture, el);
    await submit(fixture, el);

    expect(el.querySelector('form')).toBeNull();
    const heading = el.querySelector<HTMLElement>('#booking-done-title')!;
    expect(heading.textContent).toContain('Thanks, Ana Silva – your request is complete.');
    expect(document.activeElement).toBe(heading);

    const summary = el.querySelector('.done__summary')!.textContent!;
    for (const text of [
      'Ana Silva',
      'ana@example.com',
      '07700 900123',
      'Full service',
      'Road bike',
      'Tuesday 15 December 2026',
      'Morning (opening–12:00)',
      'Rear brake squeaks when wet.',
    ]) {
      expect(summary).toContain(text);
    }
    expect(el.textContent).toContain('Because this is a demo, nothing has been sent.');
    const mail = el.querySelector<HTMLAnchorElement>('a[href^="mailto:hello@spokehouse.example?subject="]')!;
    expect(mail.textContent).toContain('Send by email');
    expect(mail.getAttribute('href')).toContain('subject=Repair%20request%3A%20Full%20service');
  });

  it('"New request" resets the form and focuses the name field (B11)', async () => {
    const { fixture, el } = await setup();
    await fillValid(fixture, el);
    await submit(fixture, el);
    el.querySelector<HTMLButtonElement>('.done__actions button')!.click();
    await fixture.whenStable();
    await fixture.whenStable();

    const name = el.querySelector<HTMLInputElement>('#booking-name')!;
    expect(name.value).toBe('');
    expect(fixture.componentInstance.form.untouched).toBe(true);
    expect(el.querySelector('.summary')).toBeNull();
    expect(el.querySelector('.field__error')).toBeNull();
    expect(document.activeElement).toBe(name);
  });

  it('prefills from ?service= and ?bike= and ignores unknown ids (B12)', async () => {
    let { fixture, el } = await setup({ service: 'full-service' });
    expect(fixture.componentInstance.form.controls.service.value).toBe('full-service');
    expect(el.querySelector<HTMLSelectElement>('#booking-service')!.selectedOptions[0].textContent).toContain(
      'Full service',
    );
    document.body.replaceChildren();
    TestBed.resetTestingModule();

    ({ fixture, el } = await setup({ service: 'rocket-fuel' }));
    expect(fixture.componentInstance.form.controls.service.value).toBe('');
    document.body.replaceChildren();
    TestBed.resetTestingModule();

    ({ fixture, el } = await setup({ service: 'test-ride', bike: 'millrace' }));
    expect(fixture.componentInstance.form.controls.service.value).toBe('test-ride');
    expect(el.querySelector<HTMLTextAreaElement>('#booking-message')!.value).toBe('Test ride: The Millrace');
  });

  it('sends the bike id with a test-ride request so the server can check availability', async () => {
    const sent: BookingRequest[] = [];
    const spy: BookingSubmitter = {
      submit: (r) => {
        sent.push(r);
        return Promise.reject(new Error('stop'));
      },
    };
    const { fixture, el } = await setup({ service: 'test-ride', bike: 'millrace' }, spy);
    await fillValid(fixture, el);
    fixture.componentInstance.form.controls.service.setValue('test-ride');
    await submit(fixture, el);
    expect(sent[0]?.bikeId).toBe('millrace');

    sent.length = 0;
    fixture.componentInstance.form.controls.service.setValue('full-service');
    await submit(fixture, el);
    expect(sent[0]?.bikeId).toBeUndefined();
  });

  it('uses the injected submitter and keeps the form when it fails', async () => {
    const failing: BookingSubmitter = { submit: () => Promise.reject(new Error('offline')) };
    const { fixture, el } = await setup({}, failing);
    await fillValid(fixture, el);
    await submit(fixture, el);
    expect(el.querySelector('form')).not.toBeNull();
    expect(el.querySelector('[role=alert]')!.textContent).toContain("We couldn't send your request");
  });

  it('shows a stored reference instead of the demo note for a real backend', async () => {
    const stored: BookingSubmitter = {
      submit: () => Promise.resolve({ kind: 'stored', reference: 'SPK-1042' }),
    };
    const { fixture, el } = await setup({}, stored);
    await fillValid(fixture, el);
    await submit(fixture, el);
    expect(el.textContent).toContain('Your reference: SPK-1042');
    expect(el.textContent).not.toContain('nothing has been sent');
    expect(el.querySelector('a[href^="mailto:hello@spokehouse.example?subject"]')).toBeNull();
  });
});
