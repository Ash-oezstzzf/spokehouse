import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CLOCK } from '../../core/clock';
import HomePage from './home';

async function render(iso = '2026-12-08T10:00:00Z') {
  TestBed.configureTestingModule({
    imports: [HomePage],
    providers: [provideRouter([]), { provide: CLOCK, useValue: () => new Date(iso) }],
  });
  const fixture = TestBed.createComponent(HomePage);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('HomePage', () => {
  it('has exactly one h1 with the hero title (H1)', async () => {
    const el = await render();
    const h1s = el.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent?.trim()).toBe("Broken bike? We'll get you rolling again.");
  });

  it('shows the open-status badge, address and both CTAs in the hero (H2)', async () => {
    const el = await render();
    const hero = el.querySelector('.hero')!;
    expect(hero.querySelector('app-open-status-badge')?.textContent).toContain('Open now · until 18:30');
    expect(hero.textContent).toContain('14 Foundry Lane, Millbrook');
    const links = Array.from(hero.querySelectorAll('a')).map((a) => [a.getAttribute('href'), a.textContent?.trim()]);
    expect(links[0][0]).toBe('/booking');
    expect(links[0][1]).toContain('Request a repair');
    expect(links[1]).toEqual(['/services', 'See prices']);
  });

  it('shows the closed state when the workshop is closed', async () => {
    const el = await render('2026-12-07T12:00:00Z'); // Monday
    expect(el.querySelector('.hero')?.textContent).toContain('Closed · opens tomorrow at 8:00');
  });

  it('renders exactly 3 popular service cards with prices and durations (H3)', async () => {
    const el = await render();
    const cards = el.querySelectorAll('.popular app-service-card');
    expect(cards).toHaveLength(3);
    const text = Array.from(cards).map((c) => c.textContent ?? '');
    expect(text[0]).toContain('Puncture repair');
    expect(text[0]).toContain('£15');
    expect(text[0]).toContain('About 20 min');
    expect(text[1]).toContain('Basic service');
    expect(text[1]).toContain('£65');
    expect(text[2]).toContain('E-bike service');
    expect(text[2]).toContain('£110');
    expect(el.querySelector('a[href="/services"].sec-head__link')?.textContent).toContain(
      'All services and prices',
    );
  });

  it('lists the three steps as an ordered list', async () => {
    const el = await render();
    const steps = el.querySelectorAll('ol.steps > li');
    expect(steps).toHaveLength(3);
    expect(steps[0].querySelector('h3')?.textContent).toContain('Request');
    expect(steps[2].textContent).toContain('Pay by card, contactless or cash.');
  });

  it('says how many refurbished bikes are available (H4)', async () => {
    const el = await render();
    const teaser = el.querySelector('.teaser')!;
    expect(teaser.textContent).toContain('4 available right now.');
    expect(teaser.querySelector('a')?.getAttribute('href')).toBe('/bikes');
  });

  it('lists all 7 days with Monday and Sunday closed, plus address and visit link (H5)', async () => {
    const el = await render();
    const visit = el.querySelector('.visit')!;
    const rows = visit.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(7);
    const byDay = (name: string) =>
      Array.from(rows).find((r) => r.querySelector('th')?.textContent?.includes(name));
    expect(byDay('Monday')?.querySelector('td')?.textContent?.trim()).toBe('Closed');
    expect(byDay('Sunday')?.querySelector('td')?.textContent?.trim()).toBe('Closed');
    expect(visit.querySelector('address')?.textContent).toContain('14 Foundry Lane');
    expect(visit.querySelector('a[href="tel:+442079460321"]')).not.toBeNull();
    expect(visit.querySelector('a[href="/visit"]')?.textContent).toContain('Directions and more about us');
  });

  it('ends with the closing CTA band', async () => {
    const el = await render();
    const band = el.querySelector('app-cta-band')!;
    expect(band.querySelector('h2')?.textContent).toBe('Bike playing up?');
  });

  it('uses a logical heading order (no level skipped)', async () => {
    const el = await render();
    const levels = Array.from(el.querySelectorAll('h1, h2, h3, h4')).map((h) => Number(h.tagName[1]));
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    }
  });
});
