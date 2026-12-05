import { TestBed } from '@angular/core/testing';
import { CLOCK } from '../../core/clock';
import { HoursTable } from './hours-table';

async function render(iso: string, compact = false): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [HoursTable],
    providers: [{ provide: CLOCK, useValue: () => new Date(iso) }],
  });
  const fixture = TestBed.createComponent(HoursTable);
  fixture.componentRef.setInput('compact', compact);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('HoursTable', () => {
  it('lists Monday to Sunday with closed days', async () => {
    const el = await render('2026-12-08T10:00:00Z');
    expect(el.querySelector('caption')?.textContent?.trim()).toBe('Opening hours');
    const rows = Array.from(el.querySelectorAll('tbody tr'));
    expect(rows.length).toBe(7);
    const text = rows.map((r) =>
      Array.from(r.children)
        .map((c) => c.textContent?.replace(/\s+/g, ' ').trim())
        .join(' '),
    );
    expect(text[0]).toBe('Monday Closed');
    expect(text[1]).toBe('Tuesday (today) 8:00–18:30');
    expect(text[5]).toBe('Saturday 9:00–16:00');
    expect(text[6]).toBe('Sunday Closed');
  });

  it('marks the London weekday as today (BST evening already next day)', async () => {
    // Sat 23:30 UTC in July = Sun 00:30 BST
    const el = await render('2026-07-11T23:30:00Z', true);
    expect(el.querySelector('thead')).toBeNull();
    const today = el.querySelectorAll('.is-today');
    expect(today.length).toBe(1);
    expect(today[0].textContent).toContain('Sunday');
    expect(today[0].textContent).toContain('today');
  });
});
