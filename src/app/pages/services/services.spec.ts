import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SERVICES } from '../../data/services';
import ServicesPage, { groupServices } from './services';
import { SERVICES_CONTENT } from './services.content';

async function render(): Promise<HTMLElement> {
  TestBed.configureTestingModule({ imports: [ServicesPage], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(ServicesPage);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('groupServices', () => {
  it('groups all 8 services under the 5 categories in plan order', () => {
    const groups = groupServices();
    expect(groups.map((g) => g.label)).toEqual([
      'Quick fixes',
      'Servicing',
      'Wheels',
      'E-bike',
      'Bike fitting',
    ]);
    expect(groups.flatMap((g) => g.services.map((r) => r.service.id))).toEqual(
      SERVICES.map((s) => s.id),
    );
    expect(groups[0].number).toBe('Sec. 01');
    expect(groups[0].countLabel).toBe('3 services');
    expect(groups[2].countLabel).toBe('1 service');
  });

  it('formats prices, including "from" prices', () => {
    const rows = groupServices().flatMap((g) => g.services);
    expect(rows.find((r) => r.service.id === 'wheel-build')?.price).toBe('from £95');
    expect(rows.find((r) => r.service.id === 'full-service')?.price).toBe('£140');
    for (const r of rows) expect(r.price).toMatch(/^(from )?£\d{1,3}(,\d{3})?$/);
  });

  it('drops empty categories', () => {
    const onlyQuick = SERVICES.filter((s) => s.category === 'quick');
    expect(groupServices(onlyQuick).map((g) => g.id)).toEqual(['quick']);
  });
});

describe('ServicesPage', () => {
  it('renders one h1 and the five category h2 headings in order', async () => {
    const el = await render();
    expect(el.querySelectorAll('h1').length).toBe(1);
    expect(el.querySelector('h1')?.textContent?.trim()).toBe('Services & prices');
    const h2s = Array.from(el.querySelectorAll('.cat h2')).map((h) => h.textContent?.trim());
    expect(h2s).toEqual(['Quick fixes', 'Servicing', 'Wheels', 'E-bike', 'Bike fitting']);
  });

  it('shows every service as a card with price, duration, included list and booking link', async () => {
    const el = await render();
    const cards = el.querySelectorAll('.cat article');
    expect(cards.length).toBe(8);
    for (const s of SERVICES) {
      const card = el.querySelector(`article#${s.id}`)!;
      expect(card.textContent).toContain(s.duration);
      expect(card.querySelectorAll('ul li').length).toBe(s.includes.length);
      expect(card.querySelector('a[href^="/booking"]')?.getAttribute('href')).toBe(
        `/booking?service=${s.id}`,
      );
    }
    expect(el.querySelector('article#wheel-build')?.textContent).toContain('from £95');
  });

  it('shows the price note above the service list', async () => {
    const el = await render();
    const note = el.querySelector('.note')!;
    const firstCat = el.querySelector('.cat')!;
    expect(note.textContent).toContain(SERVICES_CONTENT.priceNote);
    expect(note.compareDocumentPosition(firstCat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has a rate card table with a row per service linking to its card', async () => {
    const el = await render();
    const table = el.querySelector('table.ratecard')!;
    expect(table.querySelector('caption')).not.toBeNull();
    expect(table.querySelectorAll('thead th[scope="col"]').length).toBe(3);
    const rows = table.querySelectorAll('.ratecard__row');
    expect(rows.length).toBe(8);
    expect(rows[0].querySelector('th[scope="row"] a')?.getAttribute('href')).toBe(
      '/services#flat-repair',
    );
    expect(rows[0].querySelector('.ratecard__price')?.textContent?.trim()).toBe('£15');
    expect(table.querySelectorAll('.ratecard__group th[scope="rowgroup"]').length).toBe(5);
  });

  it('has 6 FAQ details items, all closed', async () => {
    const el = await render();
    const items = el.querySelectorAll('details.faq');
    expect(items.length).toBe(6);
    expect(Array.from(items).every((d) => !(d as HTMLDetailsElement).open)).toBe(true);
    expect(items[0].querySelector('summary')?.textContent?.trim()).toBe('Do I need an appointment?');
  });

  it('ends with the booking CTA band', async () => {
    const el = await render();
    expect(el.querySelector('app-cta-band a')?.getAttribute('href')).toBe('/booking');
  });
});
