import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CtaButton } from './cta-button';

async function render(inputs: Record<string, unknown>): Promise<HTMLAnchorElement> {
  TestBed.configureTestingModule({ imports: [CtaButton], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(CtaButton);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  await fixture.whenStable();
  return fixture.nativeElement.querySelector('a') as HTMLAnchorElement;
}

describe('CtaButton', () => {
  it('renders a router link with query params', async () => {
    const a = await render({
      link: '/booking',
      label: 'Request this service',
      queryParams: { service: 'full-service' },
      variant: 'secondary',
    });
    expect(a.getAttribute('href')).toBe('/booking?service=full-service');
    expect(a.className).toBe('btn btn--secondary');
    expect(a.textContent?.trim()).toBe('Request this service');
  });

  it('renders tel: links as plain hrefs', async () => {
    const a = await render({ link: 'tel:+442079460321', label: 'Call us', arrow: true });
    expect(a.getAttribute('href')).toBe('tel:+442079460321');
    expect(a.querySelector('[aria-hidden="true"]')?.textContent).toBe('→');
  });
});
