import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { fill } from '../../core/fill';
import { BookingsApi } from '../../core/supabase/bookings-api';
import { BIKES } from '../../data/bikes';
import { RefurbishedBike } from '../../data/models';
import { CtaButton } from '../../shared/cta-button/cta-button';
import { BikeCard } from './bike-card';
import { BIKES_CONTENT } from './bikes.content';

@Component({
  selector: 'app-bikes-page',
  imports: [BikeCard, CtaButton],
  templateUrl: './bikes.html',
  styleUrl: './bikes.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class BikesPage {
  protected readonly c = BIKES_CONTENT;
  /** Built-in list; with a backend, updated to the availability staff set (sold bikes hidden). */
  protected readonly bikes = signal<readonly RefurbishedBike[]>(BIKES);
  protected readonly countText = computed(() =>
    fill(BIKES_CONTENT.count, {
      count: this.bikes().filter((b) => b.status === 'available').length,
      total: this.bikes().length,
    }),
  );

  constructor() {
    const api = inject(BookingsApi);
    if (api.enabled) void api.publicBikes().then((bikes) => this.bikes.set(bikes));
  }
}
