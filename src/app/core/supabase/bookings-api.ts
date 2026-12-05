import { Injectable, inject } from '@angular/core';
import { BIKES, withAvailability } from '../../data/bikes';
import { BikeType, BookingRequest, RefurbishedBike } from '../../data/models';
import { BookingStatus } from './booking-status';
import { SupabaseService } from './supabase.service';
import { DbError } from './supabase-types';

/** Requests that take longer than this are treated as "unreachable" (e.g. a paused project). */
export const REQUEST_TIMEOUT_MS = 15000;

/**
 * Explicit column list for staff reads. Never `select('*')`: the token hash
 * column is not granted, so `*` would be rejected by Postgres.
 */
export const BOOKING_COLUMNS =
  'id,reference,name,email,phone,service,bike_id,bike_type,preferred_date,slot,message,status,customer_note,created_at,updated_at';

export const BIKE_COLUMNS = 'id,name,type,price_pounds,status,sort_order';

export type BookingErrorKind = 'field' | 'bike' | 'rate-limited' | 'busy' | 'network';

/** A typed failure of `create_booking`. `field`/`rule` match the form's error keys. */
export interface BookingError {
  kind: BookingErrorKind;
  field?: string;
  rule?: string;
}

/** `invalid:...` messages from create_booking → form field + error key (booking.content BOOKING_ERRORS). */
const FIELD_ERRORS: Record<string, { field: string; rule: string }> = {
  'invalid:name': { field: 'name', rule: 'length' },
  'invalid:email': { field: 'email', rule: 'email' },
  'invalid:phone': { field: 'phone', rule: 'phone' },
  'invalid:service': { field: 'service', rule: 'service' },
  'invalid:bikeType': { field: 'bikeType', rule: 'bikeType' },
  'invalid:date:required': { field: 'date', rule: 'required' },
  'invalid:date:past': { field: 'date', rule: 'dateTooEarly' },
  'invalid:date:tooFar': { field: 'date', rule: 'dateTooLate' },
  'invalid:date:closed': { field: 'date', rule: 'dateClosed' },
  'invalid:slot': { field: 'slot', rule: 'slot' },
  'invalid:slot:saturday': { field: 'slot', rule: 'saturdayMorning' },
  'invalid:message:short': { field: 'message', rule: 'messageTooShort' },
  'invalid:message:long': { field: 'message', rule: 'messageTooLong' },
  'invalid:consent': { field: 'consent', rule: 'required' },
};

/** Maps a PostgREST error from create_booking to a typed error (see backend-plan 4.1). */
export function toBookingError(error: DbError | null | undefined): BookingError {
  const message = (error?.message ?? '').trim();
  const field = FIELD_ERRORS[message];
  if (field) return { kind: 'field', ...field };
  if (message === 'invalid:bike') return { kind: 'bike' };
  if (message === 'rate_limited') return { kind: 'rate-limited' };
  if (message === 'busy') return { kind: 'busy' };
  return { kind: 'network' };
}

export interface CreatedBooking {
  reference: string;
  token: string;
}

/** What `get_booking_by_token` returns (non-personal fields only). */
export interface TrackedBooking {
  reference: string;
  service: string;
  bikeId: string | null;
  bikeType: BikeType;
  preferredDate: string;
  slot: 'morning' | 'afternoon';
  status: BookingStatus;
  customerNote: string | null;
  createdAt: string;
  updatedAt: string;
  history: { status: BookingStatus; note: string | null; at: string }[];
}

/** A row of the staff queue (columns = BOOKING_COLUMNS). */
export interface StaffBooking {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string | null;
  service: string;
  bike_id: string | null;
  bike_type: BikeType;
  preferred_date: string;
  slot: 'morning' | 'afternoon';
  message: string;
  status: BookingStatus;
  customer_note: string | null;
  created_at: string;
  updated_at: string;
}

export type BikeAvailability = 'available' | 'reserved' | 'sold';

export interface StaffBike {
  id: string;
  name: string;
  type: string;
  price_pounds: number;
  status: BikeAvailability;
  sort_order: number;
}

/** Thrown by the staff methods; `message` is safe to show. */
export class BackendError extends Error {
  constructor(
    message: string,
    readonly code: 'network' | 'denied' | 'invalid' = 'network',
  ) {
    super(message);
    this.name = 'BackendError';
  }
}

function timeoutSignal(): AbortSignal | undefined {
  return typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
    ? AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    : undefined;
}

/** All data calls to Supabase: bookings, tracking and bike availability. */
@Injectable({ providedIn: 'root' })
export class BookingsApi {
  private readonly supabase = inject(SupabaseService);

  get enabled(): boolean {
    return this.supabase.enabled;
  }

  /** Stores a request. Resolves with the reference + one-time token, or rejects with a `BookingError`. */
  async create(req: BookingRequest, bikeId: string | null = null): Promise<CreatedBooking> {
    let result;
    try {
      const client = await this.supabase.client();
      let call = client.rpc<CreatedBooking>('create_booking', {
        p_name: req.name.trim(),
        p_email: req.email.trim(),
        p_phone: req.phone.trim(),
        p_service: req.service,
        p_bike_type: req.bikeType,
        p_date: req.date,
        p_slot: req.slot,
        p_message: req.message.trim(),
        p_consent: req.consent,
        p_bike_id: bikeId,
      });
      const signal = timeoutSignal();
      if (signal) call = call.abortSignal(signal);
      result = await call;
    } catch {
      throw { kind: 'network' } satisfies BookingError;
    }
    const data = result.data;
    if (result.error || !data?.reference || !data?.token) {
      throw toBookingError(result.error);
    }
    return { reference: data.reference, token: data.token };
  }

  /** Tracking page lookup. `null` = unknown or malformed token. Rejects on network failure. */
  async byToken(token: string): Promise<TrackedBooking | null> {
    if (!/^[0-9a-f]{64}$/.test(token)) return null;
    const client = await this.supabase.client();
    let call = client.rpc<TrackedBooking | null>('get_booking_by_token', { p_token: token });
    const signal = timeoutSignal();
    if (signal) call = call.abortSignal(signal);
    const { data, error } = await call;
    if (error) throw new BackendError(error.message);
    return data ?? null;
  }

  /** Every booking visible to staff (RLS), soonest drop-off first. */
  async staffQueue(): Promise<StaffBooking[]> {
    const client = await this.supabase.client();
    const { data, error } = await client
      .from<StaffBooking[]>('bookings')
      .select(BOOKING_COLUMNS)
      .order('preferred_date', { ascending: true })
      .order('created_at', { ascending: true });
    if (error) throw staffError(error);
    return data ?? [];
  }

  /** Changes status and/or the customer note. Returns the updated row. */
  async updateBooking(
    id: string,
    changes: { status?: BookingStatus; customer_note?: string | null },
  ): Promise<StaffBooking> {
    const client = await this.supabase.client();
    const { data, error } = await client
      .from<StaffBooking>('bookings')
      .update(changes)
      .eq('id', id)
      .select(BOOKING_COLUMNS)
      .single();
    if (error || !data) throw staffError(error);
    return data;
  }

  /**
   * The public bike list with the availability staff set in the database (sold bikes are hidden
   * by RLS). Never rejects: demo mode or any failure falls back to the built-in `BIKES`.
   */
  async publicBikes(): Promise<readonly RefurbishedBike[]> {
    if (!this.enabled) return BIKES;
    try {
      const client = await this.supabase.client();
      const { data, error } = await client
        .from<Pick<StaffBike, 'id' | 'status'>[]>('bikes')
        .select('id,status')
        .order('sort_order', { ascending: true });
      if (error || !data) return BIKES;
      return withAvailability(BIKES, new Map(data.map((b) => [b.id, b.status])));
    } catch {
      return BIKES;
    }
  }

  async staffBikes(): Promise<StaffBike[]> {
    const client = await this.supabase.client();
    const { data, error } = await client
      .from<StaffBike[]>('bikes')
      .select(BIKE_COLUMNS)
      .order('sort_order', { ascending: true });
    if (error) throw staffError(error);
    return data ?? [];
  }

  async setBikeStatus(id: string, status: BikeAvailability): Promise<StaffBike> {
    const client = await this.supabase.client();
    const { data, error } = await client
      .from<StaffBike>('bikes')
      .update({ status })
      .eq('id', id)
      .select(BIKE_COLUMNS)
      .single();
    if (error || !data) throw staffError(error);
    return data;
  }
}

function staffError(error: DbError | null): BackendError {
  const message = error?.message ?? '';
  if (message.startsWith('invalid_transition')) {
    return new BackendError('That status change is not allowed any more. Refresh the queue.', 'invalid');
  }
  if (error?.code === '23514') {
    return new BackendError('That value is not allowed (notes are limited to 500 characters).', 'invalid');
  }
  // PGRST116 = no row came back (RLS hid it); 42501 = permission denied.
  if (error?.code === '42501' || error?.code === 'PGRST116') {
    return new BackendError('Your account is not allowed to do that. Sign in again as staff.', 'denied');
  }
  return new BackendError("Couldn't reach the workshop database. Check your connection and try again.");
}
