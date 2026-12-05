import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { fill } from '../../core/fill';
import { formatPrice } from '../../core/format';
import { BackendError, BikeAvailability, BookingsApi, StaffBike } from '../../core/supabase/bookings-api';
import { STAFF_CONTENT } from './staff.content';

/** Bike availability manager: one status select per bike, saved on change. */
@Component({
  selector: 'app-staff-bikes',
  template: `
    <section class="bikes" aria-labelledby="bikes-title">
      <div class="bikes__head">
        <h2 id="bikes-title" class="bikes__title">{{ C.title }}</h2>
        <p class="u-muted">{{ C.intro }}</p>
      </div>
      @if (error(); as msg) {
        <div class="alert alert--error" role="alert"><p>{{ msg }}</p></div>
      }
      @if (loading()) {
        <p class="u-muted" role="status">{{ C.loading }}</p>
      } @else {
        <ul class="bikes__list" role="list">
          @for (b of bikes(); track b.id) {
            <li class="bike" [class.bike--sold]="b.status === 'sold'">
              <div class="bike__info">
                <span class="bike__name">{{ b.name }}</span>
                <span class="bike__meta">{{ b.type }} · <span class="u-price">{{ price(b.price_pounds) }}</span></span>
              </div>
              <div class="bike__control">
                <label class="visually-hidden" [for]="'bike-status-' + b.id">{{ label(b.name) }}</label>
                <select class="select" [id]="'bike-status-' + b.id" [value]="b.status"
                  [disabled]="savingId() === b.id" (change)="setStatus(b, $event)">
                  @for (s of statuses; track s) {
                    <option [value]="s" [selected]="s === b.status">{{ C.statuses[s] }}</option>
                  }
                </select>
                <span class="bike__saved" aria-live="polite">
                  @if (savedId() === b.id) { {{ C.saved }} }
                </span>
              </div>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .bikes { display: grid; gap: var(--sp-5); max-width: 52rem; }
    .bikes__head { display: grid; gap: var(--sp-2); }
    .bikes__title { font-size: var(--fs-xl); }
    .bikes__list { display: grid; gap: var(--sp-3); }
    .bike {
      display: flex; flex-wrap: wrap; gap: var(--sp-3); align-items: center; justify-content: space-between;
      padding: var(--sp-4) var(--sp-5);
      background: var(--c-surface); border: 1px solid var(--c-border); border-radius: var(--r-md);
      box-shadow: var(--shadow-card);
    }
    .bike--sold { background: transparent; box-shadow: none; border-style: dashed; }
    .bike--sold .bike__name { text-decoration: line-through; color: var(--c-muted); }
    .bike__info { display: grid; gap: 2px; }
    .bike__name { font-weight: 700; }
    .bike__meta { font-size: var(--fs-sm); color: var(--c-muted); }
    .bike__control { display: flex; align-items: center; gap: var(--sp-3); }
    .bike__control .select { width: 11rem; }
    .bike__saved { min-width: 3.5rem; font-size: var(--fs-sm); color: var(--c-ok); font-weight: 600; }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StaffBikes {
  protected readonly C = STAFF_CONTENT.bikes;
  protected readonly statuses: BikeAvailability[] = ['available', 'reserved', 'sold'];
  private readonly api = inject(BookingsApi);

  protected readonly bikes = signal<StaffBike[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly savingId = signal<string | null>(null);
  protected readonly savedId = signal<string | null>(null);

  constructor() {
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.bikes.set(await this.api.staffBikes());
    } catch (err) {
      this.error.set(err instanceof BackendError ? err.message : this.C.loadError);
    } finally {
      this.loading.set(false);
    }
  }

  protected price(pounds: number): string {
    return formatPrice(pounds);
  }

  protected label(name: string): string {
    return fill(this.C.statusFor, { name });
  }

  protected async setStatus(bike: StaffBike, event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const status = select.value as BikeAvailability;
    this.savingId.set(bike.id);
    this.savedId.set(null);
    this.error.set(null);
    try {
      const updated = await this.api.setBikeStatus(bike.id, status);
      this.bikes.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
      this.savedId.set(bike.id);
    } catch (err) {
      select.value = bike.status; // revert
      this.error.set(err instanceof BackendError ? err.message : this.C.loadError);
    } finally {
      this.savingId.set(null);
    }
  }
}
