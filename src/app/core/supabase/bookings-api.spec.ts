import { TestBed } from '@angular/core/testing';
import { BIKES } from '../../data/bikes';
import { BookingRequest } from '../../data/models';
import { BOOKING_COLUMNS, BookingsApi, toBookingError } from './bookings-api';
import { NETWORK_ERROR } from './fake-supabase';
import { STAFF_USER, TOKEN, fakeWithUsers, provideFakeSupabase } from './testing';

const REQUEST: BookingRequest = {
  name: ' Ana Silva ',
  email: ' ana@example.com ',
  phone: '07700 900123',
  service: 'full-service',
  bikeType: 'road',
  date: '2026-12-15',
  slot: 'morning',
  message: ' Rear brake squeaks when wet. ',
  consent: true,
};

function setup() {
  const fake = fakeWithUsers();
  TestBed.configureTestingModule({ providers: provideFakeSupabase(fake) });
  return { api: TestBed.inject(BookingsApi), fake };
}

describe('toBookingError', () => {
  it.each([
    ['invalid:name', { kind: 'field', field: 'name', rule: 'length' }],
    ['invalid:email', { kind: 'field', field: 'email', rule: 'email' }],
    ['invalid:phone', { kind: 'field', field: 'phone', rule: 'phone' }],
    ['invalid:service', { kind: 'field', field: 'service', rule: 'service' }],
    ['invalid:bikeType', { kind: 'field', field: 'bikeType', rule: 'bikeType' }],
    ['invalid:date:required', { kind: 'field', field: 'date', rule: 'required' }],
    ['invalid:date:past', { kind: 'field', field: 'date', rule: 'dateTooEarly' }],
    ['invalid:date:tooFar', { kind: 'field', field: 'date', rule: 'dateTooLate' }],
    ['invalid:date:closed', { kind: 'field', field: 'date', rule: 'dateClosed' }],
    ['invalid:slot', { kind: 'field', field: 'slot', rule: 'slot' }],
    ['invalid:slot:saturday', { kind: 'field', field: 'slot', rule: 'saturdayMorning' }],
    ['invalid:message:short', { kind: 'field', field: 'message', rule: 'messageTooShort' }],
    ['invalid:message:long', { kind: 'field', field: 'message', rule: 'messageTooLong' }],
    ['invalid:consent', { kind: 'field', field: 'consent', rule: 'required' }],
    ['invalid:bike', { kind: 'bike' }],
    ['rate_limited', { kind: 'rate-limited' }],
    ['busy', { kind: 'busy' }],
    ['TypeError: Failed to fetch', { kind: 'network' }],
    ['something unexpected', { kind: 'network' }],
  ])('%s', (message, expected) => {
    expect(toBookingError({ message })).toEqual(expected);
  });

  it('treats a missing error as network', () => {
    expect(toBookingError(null)).toEqual({ kind: 'network' });
  });
});

describe('BookingsApi', () => {
  it('calls create_booking with trimmed p_* params and returns reference + token', async () => {
    const { api, fake } = setup();
    const created = await api.create(REQUEST);
    expect(created.reference).toMatch(/^SH-[A-HJ-NP-Z2-9]{6}$/);
    expect(created.token).toMatch(/^[0-9a-f]{64}$/);
    expect(fake.log[0].args).toEqual({
      p_name: 'Ana Silva',
      p_email: 'ana@example.com',
      p_phone: '07700 900123',
      p_service: 'full-service',
      p_bike_type: 'road',
      p_date: '2026-12-15',
      p_slot: 'morning',
      p_message: 'Rear brake squeaks when wet.',
      p_consent: true,
      p_bike_id: null,
    });
  });

  it('rejects with a typed error for server validation and for network failures', async () => {
    const { api, fake } = setup();
    fake.rpcErrors['create_booking'] = { message: 'invalid:date:closed', code: '22023' };
    await expect(api.create(REQUEST)).rejects.toEqual({ kind: 'field', field: 'date', rule: 'dateClosed' });
    fake.rpcErrors = {};
    fake.failure = NETWORK_ERROR;
    await expect(api.create(REQUEST)).rejects.toEqual({ kind: 'network' });
    fake.failure = 'throw';
    await expect(api.create(REQUEST)).rejects.toEqual({ kind: 'network' });
  });

  it('byToken returns null for malformed tokens without calling the server', async () => {
    const { api, fake } = setup();
    expect(await api.byToken('not-a-token')).toBeNull();
    expect(await api.byToken(TOKEN.toUpperCase())).toBeNull();
    expect(fake.log).toHaveLength(0);
    expect(await api.byToken(TOKEN)).toBeNull();
    expect(fake.log).toHaveLength(1);
  });

  it('staff reads use the explicit column list, never *', async () => {
    const { api, fake } = setup();
    fake.session = { user: { id: STAFF_USER.id } };
    fake.addBooking({ token: TOKEN });
    const rows = await api.staffQueue();
    expect(rows).toHaveLength(1);
    expect(rows[0]).not.toHaveProperty('token');
    await api.updateBooking(rows[0].id, { status: 'confirmed' });
    await api.staffBikes();
    const selects = fake.log.map((q) => q.columns).filter(Boolean) as string[];
    expect(selects.length).toBe(3);
    for (const columns of selects) expect(columns).not.toContain('*');
    expect(BOOKING_COLUMNS).not.toContain('tracking_token_hash');
  });

  it('maps an invalid transition to a readable error', async () => {
    const { api, fake } = setup();
    fake.session = { user: { id: STAFF_USER.id } };
    const b = fake.addBooking({ token: TOKEN });
    await expect(api.updateBooking(b.id, { status: 'ready' })).rejects.toMatchObject({ code: 'invalid' });
  });
});

describe('BookingsApi.publicBikes', () => {
  function withBikes() {
    const { api, fake } = setup();
    fake.bikes = BIKES.map((b, i) => ({
      id: b.id,
      name: b.name,
      type: b.type,
      price_pounds: b.pricePounds,
      status: b.status,
      sort_order: i,
    }));
    return { api, fake };
  }

  it('applies the availability staff set and hides sold bikes (anon read)', async () => {
    const { api, fake } = withBikes();
    fake.bikes.find((b) => b.id === 'foundry')!.status = 'sold';
    fake.bikes.find((b) => b.id === 'canal')!.status = 'available';
    const bikes = await api.publicBikes();
    expect(bikes.map((b) => b.id)).toEqual(['ridgeway', 'millrace', 'canal', 'sprocket']);
    expect(bikes.find((b) => b.id === 'canal')!.status).toBe('available');
    expect(fake.log.at(-1)!.columns).toBe('id,status');
  });

  it('falls back to the built-in list on failure or when the table is empty', async () => {
    const { api, fake } = withBikes();
    fake.failure = NETWORK_ERROR;
    expect(await api.publicBikes()).toBe(BIKES);
    fake.failure = null;
    fake.bikes = [];
    expect(await api.publicBikes()).toBe(BIKES);
  });
});
