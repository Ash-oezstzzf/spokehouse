import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { fill } from '../../core/fill';
import { formatPrice, formatWeight } from '../../core/format';
import { BIKE_CONDITIONS } from '../../data/bikes';
import { RefurbishedBike } from '../../data/models';
import { CtaButton } from '../../shared/cta-button/cta-button';
import { BikeIllustration } from './bike-illustration';
import { BIKES_CONTENT } from './bikes.content';

export interface SpecRow {
  label: string;
  value: string;
}

/** The 7 spec rows of a bike, in plan order (Year · Frame size · Wheels · Gears · Brakes · Weight · Condition). */
export function bikeSpecs(bike: RefurbishedBike): SpecRow[] {
  const s = BIKES_CONTENT.specs;
  return [
    { label: s.year, value: String(bike.year) },
    { label: s.frameSize, value: bike.frameSize },
    { label: s.wheels, value: bike.wheelSize },
    { label: s.gears, value: bike.gears },
    { label: s.brakes, value: bike.brakes },
    { label: s.weight, value: formatWeight(bike.weightKg) },
    { label: s.condition, value: BIKE_CONDITIONS[bike.condition] },
  ];
}

/** Booking link for a bike: test ride when available, "something else" when reserved. */
export function bikeCta(bike: RefurbishedBike): { label: string; queryParams: Record<string, string> } {
  return bike.status === 'available'
    ? { label: BIKES_CONTENT.cta, queryParams: { service: 'test-ride', bike: bike.id } }
    : { label: BIKES_CONTENT.reservedCta, queryParams: { service: 'other' } };
}

/** Spec-sheet card for one refurbished bike. */
@Component({
  selector: 'app-bike-card',
  imports: [BikeIllustration, CtaButton],
  templateUrl: './bike-card.html',
  styleUrl: './bike-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BikeCard {
  readonly bike = input.required<RefurbishedBike>();
  /** 1-based position, used for the drawing number "Dwg. BK-01". */
  readonly index = input(1);

  protected readonly c = BIKES_CONTENT;
  protected readonly headingId = computed(() => `bike-${this.bike().id}-title`);
  protected readonly drawing = computed(() =>
    fill(this.c.drawing, { n: String(this.index()).padStart(2, '0') }),
  );
  protected readonly available = computed(() => this.bike().status === 'available');
  protected readonly price = computed(() => formatPrice(this.bike().pricePounds));
  protected readonly specs = computed(() => bikeSpecs(this.bike()));
  protected readonly cta = computed(() => bikeCta(this.bike()));
}
