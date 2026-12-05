import { BookingField } from './booking.content';

/**
 * A rejection the page can explain. With `field` + `errorKey` (a key of
 * BOOKING_ERRORS[field]) the error is shown on that control, like a client-side
 * validation error; otherwise `message` is shown above the form.
 */
export class BookingSubmitError extends Error {
  constructor(
    message: string,
    readonly field?: BookingField,
    readonly errorKey?: string,
  ) {
    super(message);
    this.name = 'BookingSubmitError';
  }
}
