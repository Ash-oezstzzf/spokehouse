import { BIKES } from '../../data/bikes';
import { FakeSupabase } from './fake-supabase';
import { SupabaseLike } from './supabase-types';

/**
 * DEV ONLY mock backend, for looking at the connected UI before a real
 * Supabase project exists. Off by default; enable it per browser tab on the
 * dev server with `?mockBackend=1` (disable with `?mockBackend=0`). It is
 * stripped from production builds (guarded by `ngDevMode`).
 *
 * Mock staff sign-in: staff@spokehouse.example / mock-staff-pass
 * Mock tracking link: /track/<DEV_MOCK_TOKEN>
 */
export const DEV_MOCK_TOKEN = 'd3e0c0ffee'.padEnd(64, '0');
const SESSION_KEY = 'spokehouse.mockSession';

function daysFromNow(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3600_000).toISOString();
}

export function createDevMockClient(): SupabaseLike {
  const fake = new FakeSupabase();
  fake.latencyMs = 350;
  fake.users = [
    { id: 'u-staff', email: 'staff@spokehouse.example', password: 'mock-staff-pass', staff: true },
    { id: 'u-cust', email: 'customer@spokehouse.example', password: 'mock-customer-pass', staff: false },
  ];
  fake.bikes = BIKES.map((b, i) => ({
    id: b.id,
    name: b.name,
    type: b.type,
    price_pounds: b.pricePounds,
    status: b.status,
    sort_order: (i + 1) * 10,
  }));

  const tracked = fake.addBooking({
    token: DEV_MOCK_TOKEN,
    reference: 'SH-7K3QF9',
    name: 'Ana Silva',
    email: 'ana@example.com',
    phone: '07700 900123',
    service: 'full-service',
    bike_type: 'road',
    preferred_date: daysFromNow(3),
    slot: 'morning',
    message: 'Gears skip under load and the front brake rubs. Would like a full service before spring.',
    created_at: hoursAgo(50),
  });
  tracked.history.push(
    { status: 'confirmed', note: 'See you Tuesday morning, any time after 8:00.', at: hoursAgo(30) },
    { status: 'in_progress', note: null, at: hoursAgo(3) },
  );
  tracked.status = 'in_progress';
  tracked.customer_note = 'Chain and cassette are worn; we will call before fitting new ones.';
  tracked.updated_at = hoursAgo(3);

  const extra: [string, string, string, string, number, 'morning' | 'afternoon', string][] = [
    ['Tom Okafor', 'tom@example.com', 'flat-repair', 'town', 1, 'afternoon', 'Rear tyre keeps going flat after a day or two.'],
    ['Priya Shah', 'priya@example.com', 'ebike-service', 'ebike', 2, 'morning', 'Motor cuts out on hills, battery seems fine.'],
    ['Lena Fischer', 'lena@example.com', 'wheel-build', 'gravel', 6, 'afternoon', 'Would like a new rear wheel built around a hub I have.'],
    ['Sam Reed', 'sam@example.com', 'brake-adjust', 'mountain', 4, 'morning', 'Hydraulic brakes feel spongy at the lever.'],
  ];
  extra.forEach(([name, email, service, bikeType, days, slot, message], i) => {
    fake.addBooking({
      token: String(i + 1).repeat(64),
      name,
      email,
      service,
      bike_type: bikeType as never,
      preferred_date: daysFromNow(days),
      slot,
      message,
      created_at: hoursAgo(20 - i * 4),
    });
  });
  const ready = fake.bookings[2];
  ready.status = 'ready';
  ready.history.push(
    { status: 'confirmed', note: null, at: hoursAgo(10) },
    { status: 'in_progress', note: null, at: hoursAgo(6) },
    { status: 'ready', note: 'Ready to collect, the new cable is in.', at: hoursAgo(1) },
  );
  ready.customer_note = 'Ready to collect, the new cable is in.';
  fake.bookings[3].status = 'confirmed';
  fake.bookings[3].history.push({ status: 'confirmed', note: null, at: hoursAgo(2) });

  try {
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) fake.session = JSON.parse(saved);
  } catch {
    // ignore
  }
  fake.onSessionChange = (s) => {
    try {
      if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
      else sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  };
  return fake;
}
