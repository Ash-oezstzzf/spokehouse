import { inject } from '@angular/core';
import { BookingError, BookingsApi } from '../../core/supabase/bookings-api';
import { BookingRequest } from '../../data/models';
import { BOOKING_CONTENT, BOOKING_ERRORS, BookingField } from './booking.content';
import { BookingSubmitError } from './booking-submit-error';
import type { BookingSubmitResult, BookingSubmitter } from './booking-submitter';

/** Turns a typed create_booking error into what the form shows. */
export function toSubmitError(error: BookingError): BookingSubmitError {
  const S = BOOKING_CONTENT.serverErrors;
  if (error.kind === 'field' && error.field && error.rule && error.field in BOOKING_ERRORS) {
    const field = error.field as BookingField;
    const messages: Record<string, string> = BOOKING_ERRORS[field];
    const message = messages[error.rule];
    if (message) return new BookingSubmitError(message, field, error.rule);
  }
  switch (error.kind) {
    case 'bike':
      return new BookingSubmitError(S.bike);
    case 'rate-limited':
      return new BookingSubmitError(S.rateLimited);
    case 'busy':
      return new BookingSubmitError(S.busy);
    default:
      return new BookingSubmitError(S.network);
  }
}

/** Stores booking requests in Supabase via the `create_booking` RPC. Create inside an injection context. */
export class SupabaseBookingSubmitter implements BookingSubmitter {
  readonly mode = 'live';
  private readonly api = inject(BookingsApi);

  async submit(request: BookingRequest): Promise<BookingSubmitResult> {
    try {
      const { reference, token } = await this.api.create(request, request.bikeId ?? null);
      return {
        kind: 'stored',
        reference,
        trackingUrl: new URL(`track/${token}`, document.baseURI).href,
      };
    } catch (err) {
      const typed =
        err && typeof err === 'object' && 'kind' in err ? (err as BookingError) : { kind: 'network' as const };
      throw toSubmitError(typed);
    }
  }
}
