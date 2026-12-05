import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Footer } from './footer';

describe('Footer', () => {
  it('shows the fictional notice, contact links and hours', async () => {
    TestBed.configureTestingModule({ imports: [Footer], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Footer);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Spokehouse is a fictional business; this is a demo site.');
    expect(el.querySelector('a[href="tel:+442079460321"]')).not.toBeNull();
    expect(el.querySelector('a[href="mailto:hello@spokehouse.example"]')).not.toBeNull();
    expect(el.querySelector('address')?.textContent).toContain('14 Foundry Lane');
    expect(el.querySelectorAll('table tbody tr').length).toBe(7);
  });
});
