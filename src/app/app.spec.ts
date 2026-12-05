import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withInMemoryScrolling } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { App } from './app';
import { routes } from './app.routes';
import { CLOCK } from './core/clock';

async function setup() {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter(
        routes,
        withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      ),
      { provide: CLOCK, useValue: () => new Date('2026-12-08T10:00:00Z') },
    ],
  });
  const fixture = TestBed.createComponent(App);
  const router = TestBed.inject(Router);
  await router.navigateByUrl('/');
  await fixture.whenStable();
  return { fixture, router, el: fixture.nativeElement as HTMLElement };
}

describe('App shell', () => {
  it('renders skip link first, header, main and footer', async () => {
    const { el } = await setup();
    const first = el.querySelector('a, button');
    expect(first?.classList).toContain('skip-link');
    expect(first?.textContent).toBe('Skip to main content');
    expect(el.querySelector('app-header header')).not.toBeNull();
    const main = el.querySelector('main#main');
    expect(main?.getAttribute('tabindex')).toBe('-1');
    expect(el.querySelector('app-footer')?.textContent).toContain(
      'Spokehouse is a fictional business; this is a demo site.',
    );
  });

  it('skip link moves focus to main', async () => {
    const { el } = await setup();
    el.querySelector<HTMLAnchorElement>('.skip-link')!.click();
    expect(document.activeElement?.id).toBe('main');
  });

  it('lazy-loads pages, sets route titles and focuses main after navigation', async () => {
    const { fixture, router, el } = await setup();
    expect(TestBed.inject(Title).getTitle()).toBe('Spokehouse Cycle Repair · Millbrook');

    await router.navigateByUrl('/services');
    await fixture.whenStable();
    expect(TestBed.inject(Title).getTitle()).toBe('Services & prices · Spokehouse');
    expect(el.querySelectorAll('main h1').length).toBe(1);
    expect(document.activeElement?.id).toBe('main');

    await router.navigateByUrl('/wheelie');
    await fixture.whenStable();
    expect(TestBed.inject(Title).getTitle()).toBe('Page not found · Spokehouse');
  });

  it('scrolls to the fragment target once the lazy page has rendered', async () => {
    const spy = vi.fn();
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = spy;
    try {
      const { fixture, router } = await setup();
      await router.navigateByUrl('/visit#directions');
      await fixture.whenStable();
      await vi.waitFor(() => expect(spy).toHaveBeenCalled(), { timeout: 1000 });
      const target = spy.mock.contexts[0] as Element;
      expect(target.id).toBe('directions');
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it('defines the six site routes plus the backend routes', () => {
    expect(routes.map((r) => r.path)).toEqual([
      '',
      'services',
      'booking',
      'bikes',
      'visit',
      'track/:token',
      'staff/sign-in',
      'staff',
      '**',
    ]);
  });
});
