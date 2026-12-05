import { Service, ServiceCategory } from './models';

/** Category order and headings for the services page (plan §2.3). */
export const SERVICE_CATEGORIES: readonly { id: ServiceCategory; label: string }[] = [
  { id: 'quick', label: 'Quick fixes' },
  { id: 'service', label: 'Servicing' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'ebike', label: 'E-bike' },
  { id: 'fitting', label: 'Bike fitting' },
];

export const SERVICES: readonly Service[] = [
  {
    id: 'flat-repair',
    category: 'quick',
    name: 'Puncture repair',
    description: 'Patch or replace the inner tube and check the tyre.',
    includes: ['Patch or replace inner tube', 'Check tyre and rim tape', 'Set tyre pressure'],
    pricePounds: 15,
    priceFrom: false,
    duration: 'About 20 min, often while you wait',
    popular: true,
  },
  {
    id: 'brake-adjust',
    category: 'quick',
    name: 'Brake adjustment',
    description: 'So you stop when you mean to.',
    includes: ['Check pads', 'Adjust brakes', 'Test ride'],
    pricePounds: 20,
    priceFrom: false,
    duration: 'About 30 min',
  },
  {
    id: 'gear-adjust',
    category: 'quick',
    name: 'Gear adjustment',
    description: 'No more jumping chain.',
    includes: ['Adjust front and rear mechs', 'Check cables', 'Lube chain'],
    pricePounds: 22,
    priceFrom: false,
    duration: 'About 30 min',
  },
  {
    id: 'basic-service',
    category: 'service',
    name: 'Basic service',
    description: 'The yearly check for your everyday bike.',
    includes: [
      'Safety check',
      'Adjust brakes and gears',
      'Clean and lube chain',
      'Check tyre pressure and bolts',
    ],
    pricePounds: 65,
    priceFrom: false,
    duration: '1 working day',
    popular: true,
  },
  {
    id: 'full-service',
    category: 'service',
    name: 'Full service',
    description: 'Stripped, cleaned and set up again – like new.',
    includes: [
      'Everything in the basic service',
      'Deep-clean drivetrain',
      'True wheels',
      'Check and grease bearings',
      'Replace cables (parts extra)',
    ],
    pricePounds: 140,
    priceFrom: false,
    duration: '2–3 working days',
  },
  {
    id: 'wheel-build',
    category: 'wheels',
    name: 'Wheel building',
    description: 'Hand-built wheels made to measure.',
    includes: [
      'Advice on rim, hub and spokes',
      'Built by hand',
      'Spoke tension measured and recorded',
      'Free re-true after 200 miles',
    ],
    pricePounds: 95,
    priceFrom: true,
    duration: '3–5 working days',
  },
  {
    id: 'ebike-service',
    category: 'ebike',
    name: 'E-bike service',
    description: 'Care for the bike and the drive system.',
    includes: [
      'Everything in the basic service',
      'Motor and battery diagnostics',
      'Software update (where available)',
      'Check connectors',
    ],
    pricePounds: 110,
    priceFrom: false,
    duration: '2 working days',
    popular: true,
  },
  {
    id: 'bike-fitting',
    category: 'fitting',
    name: 'Bike fitting',
    description: 'Fewer aches, more fun on the bike.',
    includes: [
      'Chat about aches and goals',
      'Set saddle height, position and bars',
      'Your measurements in writing',
    ],
    pricePounds: 120,
    priceFrom: false,
    duration: '90 min, by appointment',
  },
];

export const POPULAR_SERVICES: readonly Service[] = SERVICES.filter((s) => s.popular);

export function findService(id: string | null | undefined): Service | undefined {
  return id ? SERVICES.find((s) => s.id === id) : undefined;
}
