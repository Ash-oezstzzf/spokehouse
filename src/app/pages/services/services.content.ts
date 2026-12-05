/** Services & prices page copy (plan §2.3). */
export const SERVICES_CONTENT = {
  eyebrow: 'Fig. 02 — Price list',
  title: 'Services & prices',
  intro:
    "Fixed prices for labour, no surprises. If we find something else while we work, we'll ask you first.",
  priceNoteLabel: 'Note',
  priceNote:
    "Prices are for labour and include VAT. Parts are charged at shop price, and only after we've checked with you.",
  glance: {
    title: 'Price list at a glance',
    caption: 'Labour prices for all services, grouped by category',
    service: 'Service',
    duration: 'Time needed',
    price: 'Price',
  },
  includes: 'Included',
  duration: 'Time needed',
  request: 'Request this service',
  sectionLabel: 'Sec. {n}',
  serviceCount: { one: '1 service', other: '{count} services' },
  faq: {
    eyebrow: 'Fig. 03 — Questions',
    title: 'Frequently asked questions',
    stillUnsure: 'Still not sure? Give us a ring:',
  },
} as const;
