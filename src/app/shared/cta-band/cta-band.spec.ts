import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CtaBand } from './cta-band';

describe('CtaBand', () => {
  it('renders default copy and links to /booking', async () => {
    TestBed.configureTestingModule({ imports: [CtaBand], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(CtaBand);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h2')?.textContent).toBe('Bike playing up?');
    const a = el.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('/booking');
    expect(a.textContent).toContain('Request a repair');
    expect(el.querySelector('section')?.getAttribute('aria-labelledby')).toBe(
      el.querySelector('h2')?.id,
    );
  });
});
