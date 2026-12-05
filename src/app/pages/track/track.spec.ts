import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { FakeSupabase, NETWORK_ERROR } from '../../core/supabase/fake-supabase';
import { TOKEN, fakeWithUsers, provideDemoMode, provideFakeSupabase } from '../../core/supabase/testing';
import TrackPage, { buildSteps } from './track';

async function setup(providers: unknown[], token = TOKEN) {
  TestBed.configureTestingModule({
    imports: [TrackPage],
    providers: [provideRouter([]), ...(providers as never[])],
  });
  const fixture = TestBed.createComponent(TrackPage);
  fixture.componentRef.setInput('token', token);
  for (let i = 0; i < 3; i++) await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

function seeded(): FakeSupabase {
  const fake = fakeWithUsers();
  const b = fake.addBooking({
    token: TOKEN,
    reference: 'SH-7K3QF9',
    service: 'full-service',
    bike_type: 'road',
    preferred_date: '2026-12-15',
    created_at: '2026-12-08T10:00:00Z',
  });
  b.status = 'in_progress';
  b.customer_note = 'Chain is worn; we will call first.';
  b.history.push(
    { status: 'confirmed', note: null, at: '2026-12-09T09:00:00Z' },
    { status: 'in_progress', note: 'Chain is worn; we will call first.', at: '2026-12-15T11:00:00Z' },
  );
  return fake;
}

describe('TrackPage', () => {
  it('demo mode: explains that nothing is connected, no request made', async () => {
    const { el } = await setup(provideDemoMode);
    expect(el.querySelector('h1')!.textContent).toContain("isn't connected");
    expect(el.querySelector('a[href="/booking"]')).not.toBeNull();
  });

  it('renders the status as text, the stepper, the note and the history', async () => {
    const { el } = await setup(provideFakeSupabase(seeded()));
    expect(el.querySelectorAll('h1')).toHaveLength(1);
    expect(el.querySelector('[data-testid=reference]')!.textContent).toContain('SH-7K3QF9');
    expect(el.querySelector('[data-testid=status-text]')!.textContent).toContain('In progress');
    const steps = el.querySelectorAll('.stepper li');
    expect(steps).toHaveLength(5);
    expect(steps[2].getAttribute('aria-current')).toBe('step');
    expect(steps[0].textContent).toContain('(done)');
    expect(steps[3].textContent).toContain('(not yet)');
    expect(el.querySelector('[data-testid=customer-note]')!.textContent).toContain('Chain is worn');
    expect(el.querySelectorAll('.history__item')).toHaveLength(3);
    expect(el.textContent).toContain('Full service');
    expect(el.textContent).toContain('Tuesday 15 December 2026, morning');
  });

  it('shows the not-found state for an unknown token', async () => {
    const { el } = await setup(provideFakeSupabase(fakeWithUsers()), 'cd'.repeat(32));
    expect(el.querySelector('[role=alert]')!.textContent).toContain("couldn't find that booking");
  });

  it('shows a retryable error when the project is unreachable', async () => {
    const fake = seeded();
    fake.failure = NETWORK_ERROR;
    const { fixture, el } = await setup(provideFakeSupabase(fake));
    expect(el.querySelector('[role=alert]')!.textContent).toContain("couldn't load your booking");
    fake.failure = null;
    el.querySelector<HTMLButtonElement>('[role=alert] button')!.click();
    for (let i = 0; i < 3; i++) await fixture.whenStable();
    expect(el.querySelector('[data-testid=status-text]')!.textContent).toContain('In progress');
  });

  it('shows cancelled bookings without the stepper', async () => {
    const fake = seeded();
    fake.bookings[0].status = 'cancelled';
    const { el } = await setup(provideFakeSupabase(fake));
    expect(el.querySelector('[data-testid=cancelled]')).not.toBeNull();
    expect(el.querySelector('.stepper')).toBeNull();
  });

  it('sets noindex and no-referrer while open', async () => {
    const { fixture } = await setup(provideFakeSupabase(seeded()));
    const meta = TestBed.inject(Meta);
    expect(meta.getTag('name="robots"')!.content).toContain('noindex');
    expect(meta.getTag('name="referrer"')!.content).toBe('no-referrer');
    fixture.destroy();
    expect(meta.getTag('name="robots"')).toBeNull();
  });
});

describe('buildSteps', () => {
  it('marks collected as fully done', () => {
    const steps = buildSteps({
      status: 'collected',
      history: [{ status: 'collected', note: null, at: '2026-12-10T10:00:00Z' }],
    } as never);
    expect(steps.every((s) => s.state === 'done')).toBe(true);
    expect(steps[4].at).toBeTruthy();
  });
});
