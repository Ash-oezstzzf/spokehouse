import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CLOCK } from '../../core/clock';
import VisitPage from './visit';
import { VISIT_CONTENT } from './visit.content';

async function render(iso: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [VisitPage],
    providers: [provideRouter([]), { provide: CLOCK, useValue: () => new Date(iso) }],
  });
  const fixture = TestBed.createComponent(VisitPage);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

describe('VisitPage', () => {
  // Tue 8 Dec 2026, 10:00 London (GMT)
  const TUESDAY_10 = '2026-12-08T10:00:00Z';
  // Sat 12 Dec 2026, 17:00 London
  const SATURDAY_17 = '2026-12-12T17:00:00Z';

  it('renders exactly one h1 with the page title and logical h2s', async () => {
    const el = await render(TUESDAY_10);
    const h1s = el.querySelectorAll('h1');
    expect(h1s.length).toBe(1);
    expect(text(h1s[0])).toBe('About & visit');
    const h2s = [...el.querySelectorAll('h2')].map(text);
    expect(h2s).toEqual(
      expect.arrayContaining([
        'Two mechanics, one workshop',
        'Address & contact',
        'Opening hours',
        'How to get here',
        'Accessibility',
        'Frequently asked questions',
      ]),
    );
  });

  it('V1: <address> holds street, town, tel and mailto links', async () => {
    const el = await render(TUESDAY_10);
    const address = el.querySelector('address')!;
    expect(text(address)).toContain('14 Foundry Lane');
    expect(text(address)).toContain('Millbrook');
    expect(address.querySelector('a[href="tel:+442079460321"]')).not.toBeNull();
    expect(address.querySelector('a[href="mailto:hello@spokehouse.example"]')).not.toBeNull();
  });

  it('V2: hours table has a caption, 7 rows Mon–Sun and marks today', async () => {
    const el = await render(TUESDAY_10);
    const table = el.querySelector('#hours-title')!.closest('article')!.querySelector('table')!;
    expect(text(table.querySelector('caption'))).toBe('Opening hours');
    const rows = [...table.querySelectorAll('tbody tr')];
    expect(rows.length).toBe(7);
    expect(text(rows[0].querySelector('th'))).toMatch(/^Monday/);
    expect(text(rows[6].querySelector('th'))).toMatch(/^Sunday/);
    const today = rows.filter((r) => text(r).includes('today'));
    expect(today.length).toBe(1);
    expect(text(today[0])).toContain('Tuesday');
    expect(text(el)).toContain('Closed on bank holidays.');
  });

  it('V3: open-status badge agrees with the clock (open and closed)', async () => {
    const open = await render(TUESDAY_10);
    const badgeOpen = open.querySelector('#hours-title')!.closest('article')!.querySelector('app-open-status-badge');
    expect(text(badgeOpen)).toContain('Open now');
    expect(text(badgeOpen)).toContain('18:30');

    TestBed.resetTestingModule();
    const closed = await render(SATURDAY_17);
    const badgeClosed = closed.querySelector('#hours-title')!.closest('article')!.querySelector('app-open-status-badge');
    expect(text(badgeClosed)).toContain('Closed');
    expect(text(badgeClosed)).toContain('Tuesday');
    const todayRow = [...closed.querySelector('#hours-title')!.closest('article')!.querySelectorAll('tbody tr')]
      .find((r) => text(r).includes('today'));
    expect(text(todayRow)).toContain('Saturday');
  });

  it('V4: directions cover bus, train, bike and car plus the made-up-town note, no external links', async () => {
    const el = await render(TUESDAY_10);
    const section = el.querySelector('#directions')!;
    const labels = [...section.querySelectorAll('.mode__label')].map(text);
    expect(labels).toEqual(['By bus', 'By train', 'By bike', 'By car']);
    expect(text(section)).toContain('Routes 12 and 21');
    expect(text(section)).toContain('Station Road');
    expect(text(section)).toContain("Millbrook is a made-up town, so there's no real map link.");
    const external = [...el.querySelectorAll('a[href]')].filter((a) =>
      /^https?:/.test(a.getAttribute('href')!),
    );
    expect(external.length).toBe(0);
  });

  it('V5: map is inline SVG with role="img", named by map.label and described by the key', async () => {
    const el = await render(TUESDAY_10);
    const svg = el.querySelector('#directions svg[role="img"]')!;
    expect(svg).not.toBeNull();
    expect(svg.getAttribute('aria-label')).toBe(VISIT_CONTENT.map.label);
    const key = el.querySelector(`#${svg.getAttribute('aria-describedby')}`)!;
    expect(key.querySelectorAll('li').length).toBe(5);
    expect(text(key)).toContain('Spokehouse');
    expect(el.querySelector('iframe, img')).toBeNull();
    // Five numbered markers on the drawing, matching the key
    expect(svg.querySelectorAll('.map__marker').length).toBe(5);
  });

  it('V6: team names Hannah Price and Sam Okafor with initials avatars and no photos', async () => {
    const el = await render(TUESDAY_10);
    const names = [...el.querySelectorAll('.team__name')].map(text);
    expect(names).toEqual(['Hannah Price', 'Sam Okafor']);
    const avatars = [...el.querySelectorAll('.avatar')].map(text);
    expect(avatars).toEqual(['HP', 'SO']);
    expect(el.querySelector('img')).toBeNull();
  });

  it('V7: "Call us" CTA is a tel: link', async () => {
    const el = await render(TUESDAY_10);
    const calls = [...el.querySelectorAll('a')].filter((a) => text(a) === 'Call us');
    expect(calls.length).toBeGreaterThan(0);
    for (const a of calls) expect(a.getAttribute('href')).toBe('tel:+442079460321');
  });

  it('renders the 6 FAQ items as closed <details>', async () => {
    const el = await render(TUESDAY_10);
    const items = el.querySelectorAll<HTMLDetailsElement>('details.faq');
    expect(items.length).toBe(6);
    expect([...items].every((d) => !d.open)).toBe(true);
    expect(text(items[0].querySelector('summary'))).toBe('Do I need an appointment?');
  });

  it('links to the directions section on the same page', async () => {
    const el = await render(TUESDAY_10);
    const link = [...el.querySelectorAll('a')].find((a) => text(a).startsWith('How to get here'))!;
    expect(link.getAttribute('href')).toBe('/visit#directions');
    expect(el.querySelector('#directions')).not.toBeNull();
  });
});
