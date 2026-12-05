import { fill } from '../../core/fill';
import { BUSINESS } from '../../data/business';
import { BookingRequest } from '../../data/models';
import { BOOKING_CONTENT } from './booking.content';
import { serviceLabel, summaryRows } from './booking-labels';

/**
 * `mailto:` link to the workshop with the request as subject + body.
 * Every part is URL-encoded (encodeURIComponent, so spaces are %20 and line
 * breaks %0D%0A, which mail clients handle better than "+").
 */
export function buildMailto(request: BookingRequest, to: string = BUSINESS.email): string {
  const subject = fill(BOOKING_CONTENT.mail.subject, { service: serviceLabel(request.service) });
  const body = summaryRows(request)
    .map((row) => `${row.label}: ${row.value}`)
    .join('\r\n');
  return `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
