import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import NotFoundPage from './not-found';

describe('NotFoundPage', () => {
  async function render() {
    TestBed.configureTestingModule({ imports: [NotFoundPage], providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(NotFoundPage);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows one h1 with the 404 message (N1)', async () => {
    const el = await render();
    const h1s = el.querySelectorAll('h1');
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent?.trim()).toBe('This page has dropped its chain.');
    expect(el.textContent).toContain("The page you're looking for doesn't exist (any more).");
  });

  it('links to Home and Services (N2)', async () => {
    const el = await render();
    const links = Array.from(el.querySelectorAll('a')).map((a) => [a.getAttribute('href'), a.textContent?.trim()]);
    expect(links[0][0]).toBe('/');
    expect(links[0][1]).toContain('Back to home');
    expect(links[1]).toEqual(['/services', 'Services & prices']);
  });

  it('keeps the illustration decorative', async () => {
    const el = await render();
    expect(el.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});
