import { formatLongDate } from '../../core/format';
import { BIKE_TYPES, BikeType, BookingRequest } from '../../data/models';
import { findService } from '../../data/services';
import { BOOKING_CONTENT } from './booking.content';

const C = BOOKING_CONTENT;

/** Human label for a `service` value (SERVICES name, or test ride / other). */
export function serviceLabel(id: string): string {
  if (id === 'test-ride' || id === 'other') return C.extraServices[id];
  return findService(id)?.name ?? id;
}

export function bikeTypeLabel(type: BikeType): string {
  return BIKE_TYPES[type] ?? type;
}

export function slotLabel(slot: BookingRequest['slot']): string {
  return C.slots[slot];
}

export interface SummaryRow {
  label: string;
  value: string;
  /** Render in the mono stack (dates, numbers, addresses). */
  mono?: boolean;
}

/** Label/value pairs shown in the confirmation and the email body, in form order. */
export function summaryRows(request: BookingRequest): SummaryRow[] {
  const f = C.fields;
  return [
    { label: f.name.label, value: request.name },
    { label: f.email.label, value: request.email, mono: true },
    { label: f.phone.label.replace(' (optional)', ''), value: request.phone || C.done.notGiven, mono: !!request.phone },
    { label: f.service.label, value: serviceLabel(request.service) },
    { label: f.bikeType.label, value: bikeTypeLabel(request.bikeType) },
    { label: f.date.label, value: formatLongDate(request.date), mono: true },
    { label: f.slot.label, value: slotLabel(request.slot) },
    { label: f.message.label, value: request.message },
    { label: f.contact, value: request.consent ? C.done.consentYes : C.done.notGiven },
  ];
}
