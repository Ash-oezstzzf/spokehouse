import { BookingRequest } from '../../data/models';
import { buildMailto } from './mailto';
import { DemoBookingSubmitter } from './booking-submitter';

const request: BookingRequest = {
  name: 'Ana & Co',
  email: 'ana@example.com',
  phone: '',
  service: 'full-service',
  bikeType: 'road',
  date: '2026-12-15',
  slot: 'morning',
  message: 'Rear brake squeaks?',
  consent: true,
};

describe('buildMailto', () => {
  it('addresses the workshop with an encoded subject and body', () => {
    const href = buildMailto(request);
    expect(href.startsWith('mailto:hello@spokehouse.example?subject=')).toBe(true);
    const url = new URL(href);
    expect(url.searchParams.get('subject')).toBe('Repair request: Full service');
    const body = url.searchParams.get('body')!;
    expect(body).toContain('Your name: Ana & Co');
    expect(body).toContain('Preferred drop-off day: Tuesday 15 December 2026');
    expect(body).toContain('Type of bike: Road bike');
    expect(body).toContain('Phone number: Not given');
    expect(body).toContain('Drop-off time: Morning (opening–12:00)');
    // raw characters that would break the query are encoded
    expect(href).not.toContain(' ');
    expect(href).toContain('%26');
    expect(href).toContain('%3F');
    expect(href).toContain('%0D%0A');
  });

  it('demo submitter sends nothing and returns the mailto link', async () => {
    const result = await new DemoBookingSubmitter().submit(request);
    expect(result).toEqual({ kind: 'demo', mailtoHref: buildMailto(request) });
  });
});
