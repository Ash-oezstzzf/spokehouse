import { TestBed } from '@angular/core/testing';
import { CLOCK } from '../../core/clock';
import { OpenStatusBadge } from './open-status-badge';

async function render(iso: string, live = false): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [OpenStatusBadge],
    providers: [{ provide: CLOCK, useValue: () => new Date(iso) }],
  });
  const fixture = TestBed.createComponent(OpenStatusBadge);
  fixture.componentRef.setInput('live', live);
  await fixture.whenStable();
  return fixture.nativeElement.querySelector('.badge') as HTMLElement;
}

describe('OpenStatusBadge', () => {
  it('shows open state with text and open class', async () => {
    const badge = await render('2026-12-08T10:00:00Z');
    expect(badge.textContent?.trim()).toBe('Open now · until 18:30');
    expect(badge.classList).toContain('badge--open');
    expect(badge.getAttribute('role')).toBeNull();
  });

  it('shows closed state with next opening', async () => {
    const badge = await render('2026-12-12T17:00:00Z', true);
    expect(badge.textContent?.trim()).toBe('Closed · opens Tuesday at 8:00');
    expect(badge.classList).toContain('badge--closed');
    expect(badge.getAttribute('role')).toBe('status');
  });

  it('marks closing soon', async () => {
    const badge = await render('2026-12-08T18:10:00Z');
    expect(badge.textContent?.trim()).toBe('Closing soon · at 18:30');
    expect(badge.classList).toContain('badge--soon');
  });
});
