import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BIKES } from '../../data/bikes';
import { bikeCta, bikeSpecs } from './bike-card';
import { BIKE_GEOMETRY, BikeIllustration, arcPath, circlePath } from './bike-illustration';
import BikesPage from './bikes';

async function render(): Promise<HTMLElement> {
  TestBed.configureTestingModule({ imports: [BikesPage], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(BikesPage);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const SPEC_LABELS = ['Year', 'Frame size', 'Wheels', 'Gears', 'Brakes', 'Weight', 'Condition'];

describe('bike helpers', () => {
  it('bikeSpecs lists the 7 specs in order with formatted values', () => {
    const specs = bikeSpecs(BIKES.find((b) => b.id === 'foundry')!);
    expect(specs.map((s) => s.label)).toEqual(SPEC_LABELS);
    expect(specs.map((s) => s.value)).toEqual([
      '2017', 'M (54 cm)', '700c', '7-speed hub', 'Roller brakes', '15.8 kg', 'Very good',
    ]);
  });

  it('bikeCta: test ride for available bikes, "other" for reserved ones', () => {
    expect(bikeCta(BIKES.find((b) => b.id === 'ridgeway')!)).toEqual({
      label: 'Request a test ride',
      queryParams: { service: 'test-ride', bike: 'ridgeway' },
    });
    expect(bikeCta(BIKES.find((b) => b.id === 'canal')!)).toEqual({
      label: 'Reserved – ask about similar bikes',
      queryParams: { service: 'other' },
    });
  });

  it('circlePath and arcPath build valid path data', () => {
    expect(circlePath([10, 10], 5)).toBe('M5 10a5 5 0 1 0 10 0a5 5 0 1 0 -10 0');
    expect(arcPath([0, 0], 10, 180, 360)).toBe('M-10 0A10 10 0 0 1 10 0');
  });
});

describe('BikeIllustration', () => {
  for (const variant of Object.keys(BIKE_GEOMETRY) as (keyof typeof BIKE_GEOMETRY)[]) {
    it(`draws the ${variant} bike as a decorative inline SVG`, async () => {
      TestBed.configureTestingModule({ imports: [BikeIllustration] });
      const fixture = TestBed.createComponent(BikeIllustration);
      fixture.componentRef.setInput('variant', variant);
      fixture.componentRef.setInput('wheelLabel', '700c');
      fixture.componentRef.setInput('sizeLabel', 'M (54 cm)');
      await fixture.whenStable();
      const svg = (fixture.nativeElement as HTMLElement).querySelector('svg')!;
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('data-variant')).toBe(variant);
      expect(svg.querySelectorAll('.bk-spokes').length).toBe(2);
      expect(svg.textContent).toContain('Ø 700c');
      for (const p of Array.from(svg.querySelectorAll('path'))) {
        expect(p.getAttribute('d')).not.toMatch(/NaN|undefined/);
      }
    });
  }
});

describe('BikesPage', () => {
  it('renders one h1 and 5 bike cards with name, type, price and 7 specs', async () => {
    const el = await render();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Refurbished bikes');
    const cards = el.querySelectorAll('article.bike');
    expect(cards.length).toBe(5);
    BIKES.forEach((bike, i) => {
      const card = cards[i];
      expect(card.querySelector('h3')?.textContent?.trim()).toBe(bike.name);
      expect(card.textContent).toContain(bike.type);
      const dts = Array.from(card.querySelectorAll('dl dt')).map((d) => d.textContent?.trim());
      expect(dts).toEqual(SPEC_LABELS);
    });
  });

  it('shows prices like £850 and £1,450', async () => {
    const el = await render();
    const prices = Array.from(el.querySelectorAll('.bike__price .u-price')).map((p) =>
      p.textContent?.trim(),
    );
    expect(prices).toEqual(['£395', '£850', '£495', '£1,450', '£160']);
  });

  it('shows status as text and links each bike to the right booking request', async () => {
    const el = await render();
    const towpath = el.querySelector('article#canal')!;
    expect(towpath.querySelector('.badge')?.textContent).toContain('Reserved');
    expect(towpath.querySelector('a')?.getAttribute('href')).toBe('/booking?service=other');

    const millrace = el.querySelector('article#millrace')!;
    expect(millrace.querySelector('.badge')?.textContent).toContain('Available');
    expect(millrace.querySelector('a')?.getAttribute('href')).toBe(
      '/booking?service=test-ride&bike=millrace',
    );
  });

  it('uses decorative inline SVGs only, no raster images', async () => {
    const el = await render();
    expect(el.querySelectorAll('img').length).toBe(0);
    const art = el.querySelectorAll('app-bike-illustration svg');
    expect(art.length).toBe(5);
    expect(Array.from(art).every((s) => s.getAttribute('aria-hidden') === 'true')).toBe(true);
  });

  it('shows the available count and the in-store note', async () => {
    const el = await render();
    expect(el.textContent).toContain('4 of 5 available right now');
    expect(el.querySelector('.shop-note')?.textContent).toContain('sold in the workshop only');
  });
});
