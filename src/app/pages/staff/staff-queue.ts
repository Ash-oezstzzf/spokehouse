import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { fill } from '../../core/fill';
import { formatLongDate } from '../../core/format';
import {
  ALL_STATUSES,
  BookingStatus,
  STATUS_LABELS,
  nextStatuses,
} from '../../core/supabase/booking-status';
import { BackendError, BookingsApi, StaffBooking } from '../../core/supabase/bookings-api';
import { BIKE_TYPES } from '../../data/models';
import { findService } from '../../data/services';
import { STAFF_CONTENT } from './staff.content';

export type QueueFilter = 'active' | 'all' | BookingStatus;
const CLOSED: readonly BookingStatus[] = ['collected', 'cancelled'];
const NOTE_MAX = 500;

export function serviceName(id: string): string {
  if (id === 'test-ride') return 'Test ride';
  if (id === 'other') return 'Something else';
  return findService(id)?.name ?? id;
}

/** Filter + search, then group by status in workflow order (empty groups dropped). */
export function groupQueue(
  bookings: readonly StaffBooking[],
  filter: QueueFilter,
  search: string,
): { status: BookingStatus; label: string; items: StaffBooking[] }[] {
  const q = search.trim().toLowerCase();
  const visible = bookings.filter((b) => {
    if (filter === 'active' && CLOSED.includes(b.status)) return false;
    if (filter !== 'active' && filter !== 'all' && b.status !== filter) return false;
    if (!q) return true;
    return [b.reference, b.name, b.email].some((v) => v.toLowerCase().includes(q));
  });
  return ALL_STATUSES.map((status) => ({
    status,
    label: STATUS_LABELS[status],
    items: visible.filter((b) => b.status === status),
  })).filter((g) => g.items.length > 0);
}

@Component({
  selector: 'app-staff-queue',
  templateUrl: './staff-queue.html',
  styleUrl: './staff-queue.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffQueue {
  protected readonly C = STAFF_CONTENT.queue;
  protected readonly labels = STATUS_LABELS;
  protected readonly noteMax = NOTE_MAX;
  private readonly api = inject(BookingsApi);
  private readonly injector = inject(Injector);

  protected readonly bookings = signal<StaffBooking[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly filter = signal<QueueFilter>('active');
  protected readonly search = signal('');
  protected readonly selectedId = signal<string | null>(null);

  protected readonly noteDraft = signal('');
  protected readonly saving = signal(false);
  protected readonly actionMessage = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);

  protected readonly filters: { id: QueueFilter; label: string }[] = [
    { id: 'active', label: this.C.filters.active },
    ...ALL_STATUSES.map((s) => ({ id: s as QueueFilter, label: STATUS_LABELS[s] })),
    { id: 'all', label: this.C.filters.all },
  ];

  protected readonly groups = computed(() => groupQueue(this.bookings(), this.filter(), this.search()));
  protected readonly shownCount = computed(() =>
    fill(this.C.count, { count: this.groups().reduce((n, g) => n + g.items.length, 0) }),
  );
  protected readonly counts = computed(() => {
    const out: Record<string, number> = { all: this.bookings().length, active: 0 };
    for (const b of this.bookings()) {
      out[b.status] = (out[b.status] ?? 0) + 1;
      if (!CLOSED.includes(b.status)) out['active']++;
    }
    return out;
  });
  protected readonly selected = computed(
    () => this.bookings().find((b) => b.id === this.selectedId()) ?? null,
  );
  protected readonly next = computed(() => {
    const b = this.selected();
    return b ? nextStatuses(b.status) : [];
  });
  protected readonly noteChanged = computed(
    () => this.noteDraft().trim() !== (this.selected()?.customer_note ?? ''),
  );
  protected readonly noteCounter = computed(() =>
    fill(this.C.noteCounter, { count: this.noteDraft().length }),
  );

  private readonly detailHeading = viewChild<ElementRef<HTMLElement>>('detailHeading');

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.loadError.set(null);
    try {
      this.bookings.set(await this.api.staffQueue());
    } catch (err) {
      this.loadError.set(err instanceof BackendError ? err.message : this.C.loadError);
    } finally {
      this.loading.set(false);
    }
  }

  protected select(b: StaffBooking): void {
    this.selectedId.set(b.id);
    this.noteDraft.set(b.customer_note ?? '');
    this.actionMessage.set(null);
    this.actionError.set(null);
    afterNextRender(
      () => {
        const el = this.detailHeading()?.nativeElement;
        el?.focus({ preventScroll: true });
        el?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
      },
      { injector: this.injector },
    );
  }

  protected closeDetail(): void {
    const id = this.selectedId();
    this.selectedId.set(null);
    afterNextRender(() => document.getElementById(`booking-${id}`)?.focus(), {
      injector: this.injector,
    });
  }

  protected onNoteInput(event: Event): void {
    this.noteDraft.set((event.target as HTMLTextAreaElement).value);
  }

  protected setFilter(f: QueueFilter): void {
    this.filter.set(f);
  }

  protected onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected changeStatus(status: BookingStatus): Promise<void> {
    return this.save({ status }, fill(this.C.statusSaved, { status: STATUS_LABELS[status] }));
  }

  protected saveNote(): Promise<void> {
    const note = this.noteDraft().trim();
    return this.save({ customer_note: note || null }, this.C.saved);
  }

  protected serviceName = serviceName;
  protected bikeType(id: string): string {
    return BIKE_TYPES[id as keyof typeof BIKE_TYPES] ?? id;
  }
  protected date(iso: string): string {
    return formatLongDate(iso);
  }
  protected shortDate(iso: string): string {
    return formatLongDate(iso).split(' ').slice(0, 3).join(' ');
  }
  protected stamp(iso: string): string {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  }

  private async save(
    changes: { status?: BookingStatus; customer_note?: string | null },
    success: string,
  ): Promise<void> {
    const b = this.selected();
    if (!b || this.saving()) return;
    this.saving.set(true);
    this.actionMessage.set(null);
    this.actionError.set(null);
    try {
      const updated = await this.api.updateBooking(b.id, changes);
      this.bookings.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
      this.noteDraft.set(updated.customer_note ?? '');
      this.actionMessage.set(success);
    } catch (err) {
      this.actionError.set(err instanceof BackendError ? err.message : this.C.loadError);
    } finally {
      this.saving.set(false);
    }
  }
}
