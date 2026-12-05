import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatPrice } from '../../core/format';
import { SITE_CONTENT } from '../../core/site-content';
import { Service } from '../../data/models';
import { SERVICES } from '../../data/services';
import { CtaButton } from '../cta-button/cta-button';

/**
 * Job-ticket style service card.
 * - full (default): `<article id="{service.id}">` with included list and
 *   "Request this service" -> /booking?service=<id>
 * - compact: whole card links to /services#<id>; no included list.
 */
@Component({
  selector: 'app-service-card',
  imports: [RouterLink, CtaButton],
  templateUrl: './service-card.html',
  styleUrl: './service-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServiceCard {
  readonly service = input.required<Service>();
  readonly compact = input(false);
  /** Heading level of the service name (default h3, under a page/section h2). */
  readonly headingLevel = input<2 | 3>(3);

  protected readonly t = SITE_CONTENT.service;
  protected readonly price = computed(() =>
    formatPrice(this.service().pricePounds, this.service().priceFrom),
  );
  protected readonly ticket = computed(() => {
    const n = SERVICES.findIndex((s) => s.id === this.service().id) + 1;
    return `SVC-${String(n > 0 ? n : 0).padStart(2, '0')}`;
  });
  protected readonly headingId = computed(() => `svc-${this.service().id}-title`);
  protected readonly bookingParams = computed(() => ({ service: this.service().id }));
}
