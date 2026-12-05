import { DestroyRef, InjectionToken, Signal, inject, signal } from '@angular/core';

/**
 * Source of "now". Override in tests:
 *   providers: [{ provide: CLOCK, useValue: () => new Date('2026-12-08T10:00:00Z') }]
 */
export const CLOCK = new InjectionToken<() => Date>('CLOCK', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

/**
 * A signal holding the current time from CLOCK, refreshed every `intervalMs`
 * (default 60 s). The interval is cleared when the calling component is destroyed.
 * Must be called in an injection context (field initialiser or constructor).
 */
export function injectNow(intervalMs = 60_000): Signal<Date> {
  const clock = inject(CLOCK);
  const now = signal(clock());
  const id = setInterval(() => now.set(clock()), intervalMs);
  inject(DestroyRef).onDestroy(() => clearInterval(id));
  return now.asReadonly();
}
