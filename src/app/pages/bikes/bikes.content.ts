/** Refurbished bikes page copy (plan §2.5). */
export const BIKES_CONTENT = {
  eyebrow: 'Fig. 04 — Refurbished',
  title: 'Refurbished bikes',
  intro:
    'We strip, check and set up every bike ourselves. Each one comes with a 6-month warranty and a free basic service after 3 months.',
  promise: [
    { id: 'checked', title: 'Stripped and checked', text: 'Set up by our mechanics' },
    { id: 'warranty', title: '6-month warranty', text: 'On every bike we sell' },
    { id: 'service', title: 'Free basic service', text: 'After 3 months' },
  ],
  listTitle: 'In the workshop now',
  count: '{count} of {total} available right now',
  note: 'Bikes are sold in the workshop only – no delivery. Test rides any time during opening hours.',
  noteLink: 'Opening hours and directions',
  tag: 'Refurbished',
  drawing: 'Dwg. BK-{n}',
  statusLabel: 'Status:',
  status: { available: 'Available', reserved: 'Reserved' },
  priceLabel: 'Price',
  cta: 'Request a test ride',
  reservedCta: 'Reserved – ask about similar bikes',
  specs: {
    year: 'Year',
    frameSize: 'Frame size',
    wheels: 'Wheels',
    gears: 'Gears',
    brakes: 'Brakes',
    weight: 'Weight',
    condition: 'Condition',
  },
} as const;
