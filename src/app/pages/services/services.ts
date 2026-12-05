import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fill } from '../../core/fill';
import { formatPrice } from '../../core/format';
import { BUSINESS } from '../../data/business';
import { FAQ } from '../../data/faq';
import { Service, ServiceCategory } from '../../data/models';
import { SERVICE_CATEGORIES, SERVICES } from '../../data/services';
import { CtaBand } from '../../shared/cta-band/cta-band';
import { ServiceCard } from '../../shared/service-card/service-card';
import { FaqList } from './faq-list';
import { SERVICES_CONTENT } from './services.content';

export interface ServiceGroup {
  id: ServiceCategory;
  label: string;
  /** Section label, e.g. "Sec. 01" */
  number: string;
  /** "3 services" */
  countLabel: string;
  services: readonly ServiceRow[];
}

export interface ServiceRow {
  service: Service;
  price: string;
}

/** Services in plan order, grouped under the category headings (order of SERVICE_CATEGORIES). */
export function groupServices(services: readonly Service[] = SERVICES): ServiceGroup[] {
  const c = SERVICES_CONTENT;
  return SERVICE_CATEGORIES.map((cat, i) => {
    const rows = services
      .filter((s) => s.category === cat.id)
      .map((service) => ({ service, price: formatPrice(service.pricePounds, service.priceFrom) }));
    return {
      id: cat.id,
      label: cat.label,
      number: fill(c.sectionLabel, { n: String(i + 1).padStart(2, '0') }),
      countLabel:
        rows.length === 1 ? c.serviceCount.one : fill(c.serviceCount.other, { count: rows.length }),
      services: rows,
    };
  }).filter((g) => g.services.length > 0);
}

@Component({
  selector: 'app-services-page',
  imports: [RouterLink, ServiceCard, CtaBand, FaqList],
  templateUrl: './services.html',
  styleUrl: './services.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ServicesPage {
  protected readonly c = SERVICES_CONTENT;
  protected readonly groups = groupServices();
  protected readonly faq = FAQ;
  protected readonly business = BUSINESS;
}
