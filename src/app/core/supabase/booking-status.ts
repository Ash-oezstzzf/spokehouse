/** Repair workflow, mirrored from the `bookings_check_transition` trigger in 0001_init.sql. */
export type BookingStatus =
  | 'received'
  | 'confirmed'
  | 'in_progress'
  | 'ready'
  | 'collected'
  | 'cancelled';

/** The happy path, in order (cancelled is a side exit). */
export const STATUS_FLOW: readonly BookingStatus[] = [
  'received',
  'confirmed',
  'in_progress',
  'ready',
  'collected',
];

export const ALL_STATUSES: readonly BookingStatus[] = [...STATUS_FLOW, 'cancelled'];

export const STATUS_LABELS: Record<BookingStatus, string> = {
  received: 'Received',
  confirmed: 'Confirmed',
  in_progress: 'In progress',
  ready: 'Ready for pickup',
  collected: 'Collected',
  cancelled: 'Cancelled',
};

/** Customer-facing one-liners for the tracking page. */
export const STATUS_DESCRIPTIONS: Record<BookingStatus, string> = {
  received: "We've got your request and will reply within one working day.",
  confirmed: "Your slot is confirmed. Bring your bike in on the day you've agreed with us.",
  in_progress: 'Your bike is on the stand and a mechanic is working on it.',
  ready: 'All done! Your bike is ready to collect during opening hours.',
  collected: 'Collected. Thanks for choosing Spokehouse, enjoy the ride.',
  cancelled: 'This booking was cancelled. Call us if that seems wrong.',
};

const NEXT: Record<BookingStatus, readonly BookingStatus[]> = {
  received: ['confirmed', 'cancelled'],
  confirmed: ['in_progress', 'cancelled'],
  in_progress: ['ready', 'cancelled'],
  ready: ['collected', 'cancelled'],
  collected: [],
  cancelled: [],
};

/** Statuses a booking may move to next (the server enforces the same rule). */
export function nextStatuses(status: BookingStatus): readonly BookingStatus[] {
  return NEXT[status] ?? [];
}

export function isBookingStatus(value: unknown): value is BookingStatus {
  return typeof value === 'string' && (ALL_STATUSES as readonly string[]).includes(value);
}
