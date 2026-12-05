import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Meta } from '@angular/platform-browser';
import { formatLongDate } from '../../core/format';
import {
  BookingStatus,
  STATUS_DESCRIPTIONS,
  STATUS_FLOW,
  STATUS_LABELS,
} from '../../core/supabase/booking-status';
import { BookingsApi, TrackedBooking } from '../../core/supabase/bookings-api';
import { BUSINESS } from '../../data/business';
import { BIKE_TYPES } from '../../data/models';
import { findService } from '../../data/services';
import { NotConnected } from '../../shared/not-connected/not-connected';
import { TRACK_CONTENT } from './track.content';

type LoadState = 'loading' | 'found' | 'not-found' | 'error';

const SLOT_LABELS = { morning: 'morning', afternoon: 'afternoon' } as const;
const EXTRA_SERVICES: Record<string, string> = {
  'test-ride': 'Test ride (refurbished bike)',
  other: 'Something else',
};

const stampFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** "Tue 8 Dec, 10:00" in London time. */
export function formatStamp(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : stampFormat.format(d).replace(' at ', ', ');
}

export interface TrackStep {
  status: BookingStatus;
  label: string;
  state: 'done' | 'current' | 'upcoming';
  at: string | null;
}

/** Stepper model: steps up to the current status are done, the current one is highlighted. */
export function buildSteps(booking: TrackedBooking): TrackStep[] {
  const current = STATUS_FLOW.indexOf(booking.status);
  return STATUS_FLOW.map((status, i) => {
    const reached = [...booking.history].reverse().find((h) => h.status === status);
    return {
      status,
      label: STATUS_LABELS[status],
      state: i < current ? 'done' : i === current ? (status === 'collected' ? 'done' : 'current') : 'upcoming',
      at: i <= current && reached ? formatStamp(reached.at) : null,
    };
  });
}

/** `/track/:token`: the customer's secret status page (no account needed). */
@Component({
  selector: 'app-track-page',
  imports: [NotConnected],
  templateUrl: './track.html',
  styleUrl: './track.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class TrackPage {
  /** Route param, bound by the router. */
  readonly token = input<string>('');

  protected readonly C = TRACK_CONTENT;
  protected readonly business = BUSINESS;
  protected readonly labels = STATUS_LABELS;
  protected readonly descriptions = STATUS_DESCRIPTIONS;

  private readonly api = inject(BookingsApi);
  protected readonly enabled = this.api.enabled;

  protected readonly state = signal<LoadState>('loading');
  protected readonly booking = signal<TrackedBooking | null>(null);
  protected readonly refreshing = signal(false);
  protected readonly refreshFailed = signal(false);

  protected readonly steps = computed(() => {
    const b = this.booking();
    return b ? buildSteps(b) : [];
  });
  protected readonly cancelled = computed(() => this.booking()?.status === 'cancelled');
  protected readonly details = computed(() => {
    const b = this.booking();
    if (!b) return [];
    return [
      { label: this.C.details.service, value: findService(b.service)?.name ?? EXTRA_SERVICES[b.service] ?? b.service },
      { label: this.C.details.bikeType, value: BIKE_TYPES[b.bikeType] ?? b.bikeType },
      { label: this.C.details.dropOff, value: `${formatLongDate(b.preferredDate)}, ${SLOT_LABELS[b.slot] ?? b.slot}` },
      { label: this.C.details.updated, value: formatStamp(b.updatedAt) },
    ];
  });
  /** Newest first. */
  protected readonly history = computed(() =>
    [...(this.booking()?.history ?? [])].reverse().map((h) => ({
      ...h,
      label: STATUS_LABELS[h.status] ?? h.status,
      when: formatStamp(h.at),
    })),
  );

  constructor() {
    // The token is a secret: keep this page out of search engines and Referer headers.
    const meta = inject(Meta);
    meta.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    meta.updateTag({ name: 'referrer', content: 'no-referrer' });
    inject(DestroyRef).onDestroy(() => {
      meta.removeTag('name="robots"');
      meta.removeTag('name="referrer"');
    });

    effect(() => {
      const token = this.token();
      untracked(() => void this.load(token, false));
    });
  }

  protected refresh(): void {
    void this.load(this.token(), true);
  }

  private async load(token: string, keepContent: boolean): Promise<void> {
    if (!this.enabled) return;
    this.refreshFailed.set(false);
    if (keepContent) this.refreshing.set(true);
    else this.state.set('loading');
    try {
      const found = await this.api.byToken((token ?? '').trim());
      this.booking.set(found);
      this.state.set(found ? 'found' : 'not-found');
    } catch {
      if (keepContent && this.booking()) this.refreshFailed.set(true);
      else this.state.set('error');
    } finally {
      this.refreshing.set(false);
    }
  }
}
