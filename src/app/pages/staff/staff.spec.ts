import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthStore } from '../../core/supabase/auth-store';
import { FakeSupabase } from '../../core/supabase/fake-supabase';
import {
  CUSTOMER_USER,
  STAFF_USER,
  TOKEN,
  fakeWithUsers,
  provideDemoMode,
  provideFakeSupabase,
} from '../../core/supabase/testing';
import StaffSignInPage from './sign-in';
import StaffPage from './staff';
import { groupQueue } from './staff-queue';

async function settle(fixture: { whenStable(): Promise<unknown> }, n = 4) {
  for (let i = 0; i < n; i++) await fixture.whenStable();
}

function staffFake(): FakeSupabase {
  const fake = fakeWithUsers();
  fake.session = { user: { id: STAFF_USER.id, email: STAFF_USER.email } };
  fake.addBooking({ token: TOKEN, id: 'b1', reference: 'SH-AAAAAA', name: 'Ana Silva', preferred_date: '2026-12-15' });
  fake.addBooking({ token: 'cd'.repeat(32), id: 'b2', reference: 'SH-BBBBBB', name: 'Tom Okafor', status: 'ready', preferred_date: '2026-12-10' });
  fake.addBooking({ token: 'ef'.repeat(32), id: 'b3', reference: 'SH-CCCCCC', name: 'Old Job', status: 'collected', preferred_date: '2026-12-01' });
  fake.bikes = [
    { id: 'foundry', name: 'The Foundry', type: 'Town bike', price_pounds: 395, status: 'available', sort_order: 10 },
    { id: 'canal', name: 'The Towpath', type: 'Electric hybrid', price_pounds: 1450, status: 'reserved', sort_order: 40 },
  ];
  return fake;
}

async function setupStaff(fake = staffFake()) {
  TestBed.configureTestingModule({
    imports: [StaffPage],
    providers: [provideRouter([]), ...provideFakeSupabase(fake)],
  });
  await TestBed.inject(AuthStore).init();
  const fixture = TestBed.createComponent(StaffPage);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  document.body.appendChild(el);
  return { fixture, el, fake };
}

describe('groupQueue', () => {
  const rows = staffFake().bookings;
  it('hides closed jobs by default and groups in workflow order', () => {
    const groups = groupQueue(rows, 'active', '');
    expect(groups.map((g) => g.status)).toEqual(['received', 'ready']);
  });
  it('filters by status and searches reference, name and email', () => {
    expect(groupQueue(rows, 'collected', '').flatMap((g) => g.items.map((b) => b.id))).toEqual(['b3']);
    expect(groupQueue(rows, 'all', 'okafor').flatMap((g) => g.items.map((b) => b.id))).toEqual(['b2']);
    expect(groupQueue(rows, 'all', 'sh-aaa').flatMap((g) => g.items.map((b) => b.id))).toEqual(['b1']);
  });
});

describe('StaffPage', () => {
  afterEach(() => document.body.replaceChildren());

  it('demo mode: shows the not-connected state', async () => {
    TestBed.configureTestingModule({ imports: [StaffPage], providers: [provideRouter([]), ...provideDemoMode] });
    const fixture = TestBed.createComponent(StaffPage);
    await settle(fixture);
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')!.textContent).toContain("isn't connected");
  });

  it('lists open jobs grouped by status', async () => {
    const { el } = await setupStaff();
    const groups = [...el.querySelectorAll('.group__title')].map((h) => h.textContent!.trim());
    expect(groups[0]).toContain('Received');
    expect(groups[1]).toContain('Ready for pickup');
    expect(el.textContent).not.toContain('SH-CCCCCC');
  });

  it('offers only the allowed next statuses and saves a status change', async () => {
    const { fixture, el, fake } = await setupStaff();
    el.querySelector<HTMLButtonElement>('#booking-b1')!.click();
    await settle(fixture);
    const buttons = [...el.querySelectorAll<HTMLButtonElement>('.detail__actions button')];
    expect(buttons.map((b) => b.textContent!.trim().replace(/\s*→$/, ''))).toEqual(['Confirmed', 'Cancelled']);
    buttons[0].click();
    await settle(fixture);
    expect(fake.bookings[0].status).toBe('confirmed');
    expect(el.querySelector('[data-testid=detail-status]')!.textContent).toContain('Confirmed');
    expect(el.querySelector('.detail__feedback')!.textContent).toContain('Status changed to Confirmed');
    const next = [...el.querySelectorAll('.detail__actions button')].map((b) => b.textContent!.trim());
    expect(next[0]).toContain('In progress');
  });

  it('saves the customer note', async () => {
    const { fixture, el, fake } = await setupStaff();
    el.querySelector<HTMLButtonElement>('#booking-b1')!.click();
    await settle(fixture);
    const note = el.querySelector<HTMLTextAreaElement>('#detail-note')!;
    note.value = 'Please bring the key for the lock.';
    note.dispatchEvent(new Event('input'));
    await settle(fixture);
    [...el.querySelectorAll<HTMLButtonElement>('.detail__note button')][0].click();
    await settle(fixture);
    expect(fake.bookings[0].customer_note).toBe('Please bring the key for the lock.');
    expect(fake.bookings[0].history.at(-1)!.note).toBe('Please bring the key for the lock.');
  });

  it('shows the server error when a transition is rejected', async () => {
    const { fixture, el, fake } = await setupStaff();
    el.querySelector<HTMLButtonElement>('#booking-b1')!.click();
    await settle(fixture);
    fake.bookings[0].status = 'collected'; // changed by someone else meanwhile
    el.querySelector<HTMLButtonElement>('.detail__actions button')!.click();
    await settle(fixture);
    expect(el.querySelector('.detail [role=alert]')!.textContent).toContain('not allowed');
  });

  it('bike tab: changes availability', async () => {
    const { fixture, el, fake } = await setupStaff();
    el.querySelector<HTMLButtonElement>('#staff-tab-bikes')!.click();
    await settle(fixture);
    const select = el.querySelector<HTMLSelectElement>('#bike-status-foundry')!;
    expect(el.querySelector('label[for=bike-status-foundry]')!.textContent).toContain('Status of The Foundry');
    select.value = 'sold';
    select.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(fake.bikes[0].status).toBe('sold');
    expect(el.textContent).toContain('Saved');
  });
});

describe('StaffSignInPage', () => {
  afterEach(() => document.body.replaceChildren());

  async function setupSignIn(fake = fakeWithUsers()) {
    TestBed.configureTestingModule({
      imports: [StaffSignInPage],
      providers: [provideRouter([{ path: 'staff', children: [] }]), ...provideFakeSupabase(fake)],
    });
    const fixture = TestBed.createComponent(StaffSignInPage);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, fake };
  }

  function fill(el: HTMLElement, email: string, password: string) {
    const e = el.querySelector<HTMLInputElement>('#staff-email')!;
    e.value = email;
    e.dispatchEvent(new Event('input'));
    const p = el.querySelector<HTMLInputElement>('#staff-password')!;
    p.value = password;
    p.dispatchEvent(new Event('input'));
  }

  it('demo mode: not-connected state', async () => {
    TestBed.configureTestingModule({ imports: [StaffSignInPage], providers: [provideRouter([]), ...provideDemoMode] });
    const fixture = TestBed.createComponent(StaffSignInPage);
    await settle(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain("isn't connected");
  });

  it('signs staff in and navigates to /staff', async () => {
    const { fixture, el } = await setupSignIn();
    const nav = vi.spyOn(TestBed.inject(Router), 'navigateByUrl');
    fill(el, STAFF_USER.email, STAFF_USER.password);
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(nav).toHaveBeenCalledWith('/staff');
  });

  it('shows a message for wrong credentials and for non-staff accounts', async () => {
    const { fixture, el } = await setupSignIn();
    fill(el, STAFF_USER.email, 'nope');
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(el.querySelector('[data-testid=signin-error]')!.textContent).toContain("don't match");

    fill(el, CUSTOMER_USER.email, CUSTOMER_USER.password);
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(el.querySelector('[data-testid=signin-error]')!.textContent).toContain("doesn't have staff access");
    expect(TestBed.inject(AuthStore).isSignedIn()).toBe(false);
  });

  it('password reset request always shows the same confirmation', async () => {
    const { fixture, el } = await setupSignIn();
    [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes('Forgot'))!.click();
    await settle(fixture);
    expect(el.querySelector('h1')!.textContent).toContain('Reset your password');
    const e = el.querySelector<HTMLInputElement>('#staff-email')!;
    e.value = 'nobody@example.com';
    e.dispatchEvent(new Event('input'));
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await settle(fixture);
    expect(el.querySelector('[role=status]')!.textContent).toContain("If an account exists");
  });
});
