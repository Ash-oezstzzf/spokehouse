import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fill } from '../../core/fill';
import { SITE_CONTENT } from '../../core/site-content';
import { BookingsApi } from '../../core/supabase/bookings-api';
import { AVAILABLE_BIKE_COUNT } from '../../data/bikes';
import { BUSINESS } from '../../data/business';
import { POPULAR_SERVICES } from '../../data/services';
import { CtaBand } from '../../shared/cta-band/cta-band';
import { CtaButton } from '../../shared/cta-button/cta-button';
import { HoursTable } from '../../shared/hours-table/hours-table';
import { OpenStatusBadge } from '../../shared/open-status-badge/open-status-badge';
import { ServiceCard } from '../../shared/service-card/service-card';
import { HeroBike } from './hero-bike';
import { HOME_CONTENT } from './home.content';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, CtaBand, CtaButton, HoursTable, OpenStatusBadge, ServiceCard, HeroBike],
  templateUrl: './home.html',
  styleUrl: './home.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class HomePage {
  protected readonly c = HOME_CONTENT;
  protected readonly cta = SITE_CONTENT.cta;
  protected readonly business = BUSINESS;
  protected readonly popular = POPULAR_SERVICES;
  /** Built-in count; with a backend, the live number of available bikes. */
  protected readonly bikeCount = signal(AVAILABLE_BIKE_COUNT);
  protected readonly bikeCountLabel = computed(() => String(this.bikeCount()).padStart(2, '0'));
  protected readonly bikesText = computed(() =>
    fill(HOME_CONTENT.bikes.text, { count: this.bikeCount() }),
  );

  constructor() {
    const api = inject(BookingsApi);
    if (api.enabled) {
      void api
        .publicBikes()
        .then((bikes) => this.bikeCount.set(bikes.filter((b) => b.status === 'available').length));
    }
  }
}
