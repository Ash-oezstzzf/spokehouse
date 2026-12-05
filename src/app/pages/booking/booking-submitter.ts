import { InjectionToken, inject } from '@angular/core';
import { SupabaseService } from '../../core/supabase/supabase.service';
import { BookingRequest } from '../../data/models';
import { buildMailto } from './mailto';
import { SupabaseBookingSubmitter } from './supabase-booking-submitter';

/**
 * Outcome of a submit.
 * - `demo`: nothing was sent (no backend); offer the mailto link instead.
 * - `stored`: a backend saved the request (phase 2, e.g. Supabase RPC);
 *   `reference` is shown to the customer, `trackingUrl` optionally links to
 *   the secret status page.
 */
export type BookingSubmitResult =
  | { kind: 'demo'; mailtoHref: string }
  | { kind: 'stored'; reference: string; trackingUrl?: string; mailtoHref?: string };

/**
 * Sends a validated booking request somewhere. The page only talks to this
 * interface, so a real backend can be swapped in with a provider, e.g.
 *   { provide: BOOKING_SUBMITTER, useClass: SupabaseBookingSubmitter }
 * Implementations should reject (throw) on failure; the page then shows an
 * error and keeps the form filled in.
 */
export interface BookingSubmitter {
  /** `live` = requests are really stored (hides the demo notice). Default: demo. */
  readonly mode?: 'demo' | 'live';
  submit(request: BookingRequest): Promise<BookingSubmitResult>;
}

export { BookingSubmitError } from './booking-submit-error';

/** Demo implementation: sends nothing, no network, just builds the mailto link. */
export class DemoBookingSubmitter implements BookingSubmitter {
  readonly mode = 'demo';
  submit(request: BookingRequest): Promise<BookingSubmitResult> {
    return Promise.resolve({ kind: 'demo', mailtoHref: buildMailto(request) });
  }
}

export const BOOKING_SUBMITTER = new InjectionToken<BookingSubmitter>('BOOKING_SUBMITTER', {
  providedIn: 'root',
  // Real storage only when a Supabase project is configured (environment.ts). The
  // choice lives here, not in app.config, so this code stays in the lazy booking chunk.
  factory: () =>
    inject(SupabaseService).enabled ? new SupabaseBookingSubmitter() : new DemoBookingSubmitter(),
});
