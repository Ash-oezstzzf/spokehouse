import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SERVICES } from '../../data/services';
import { ServiceCard } from './service-card';

async function render(id: string, compact: boolean): Promise<HTMLElement> {
  TestBed.configureTestingModule({ imports: [ServiceCard], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(ServiceCard);
  fixture.componentRef.setInput('service', SERVICES.find((s) => s.id === id)!);
  fixture.componentRef.setInput('compact', compact);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('ServiceCard', () => {
  it('full card shows price, duration, included list and booking link', async () => {
    const el = await render('wheel-build', false);
    expect(el.querySelector('article')?.id).toBe('wheel-build');
    expect(el.querySelector('h3')?.textContent?.trim()).toBe('Wheel building');
    expect(el.querySelector('.svc__price')?.textContent).toContain('from £95');
    expect(el.textContent).toContain('3–5 working days');
    expect(el.querySelectorAll('ul li').length).toBe(4);
    expect(el.querySelector('.svc__cta a')?.getAttribute('href')).toBe(
      '/booking?service=wheel-build',
    );
  });

  it('compact card links to the services page and hides the list', async () => {
    const el = await render('flat-repair', true);
    expect(el.querySelector('article')?.id).toBe('');
    expect(el.querySelector('h3 a')?.getAttribute('href')).toBe('/services#flat-repair');
    expect(el.querySelector('ul')).toBeNull();
    expect(el.querySelector('.u-label')?.textContent).toBe('SVC-01');
  });
});
