/** Shared copy (plan §2.1). Interpolate `{placeholders}` with `fill()` from `core/fill.ts`. */
export const SITE_CONTENT = {
  skipLink: 'Skip to main content',
  brandName: 'Spokehouse',
  brandTagline: 'Cycle Repair · Millbrook',
  nav: {
    home: 'Home',
    services: 'Services & prices',
    booking: 'Book a repair',
    bikes: 'Refurbished bikes',
    visit: 'About & visit',
    menu: 'Menu',
    close: 'Close menu',
    label: 'Main',
  },
  status: {
    open: 'Open now · until {time}',
    closingSoon: 'Closing soon · at {time}',
    closed: 'Closed · opens {day} at {time}',
    today: 'today',
    tomorrow: 'tomorrow',
  },
  hours: {
    closed: 'Closed',
    caption: 'Opening hours',
    today: 'today',
    dayHeader: 'Day',
    hoursHeader: 'Hours',
  },
  footer: {
    address: 'Spokehouse Cycle Repair · 14 Foundry Lane · Millbrook',
    phone: '020 7946 0321',
    email: 'hello@spokehouse.example',
    disclaimer:
      'Spokehouse is a fictional business; this is a demo site. The town, address, phone number and email are made up.',
    privacy: 'No cookies, no tracking, no data collected.',
    copy: '© 2026 Spokehouse (demo)',
    addressTitle: 'Find us',
    hoursTitle: 'Opening hours',
    contactTitle: 'Contact',
    visitLink: 'Directions and more about us',
  },
  cta: {
    book: 'Request a repair',
    prices: 'See prices',
    band: {
      title: 'Bike playing up?',
      text: "Send us a request and we'll get back to you within one working day.",
    },
  },
  service: {
    includes: 'Included',
    duration: 'Time needed',
    request: 'Request this service',
    plusParts: 'plus parts',
  },
} as const;

/** Route titles (plan §2.1). */
export const ROUTE_TITLES = {
  home: 'Spokehouse Cycle Repair · Millbrook',
  services: 'Services & prices · Spokehouse',
  booking: 'Book a repair · Spokehouse',
  bikes: 'Refurbished bikes · Spokehouse',
  visit: 'About & visit · Spokehouse',
  notFound: 'Page not found · Spokehouse',
} as const;

export interface NavItem {
  path: string;
  label: string;
  exact: boolean;
}

/** Header navigation, in display order. */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: SITE_CONTENT.nav.home, exact: true },
  { path: '/services', label: SITE_CONTENT.nav.services, exact: false },
  { path: '/bikes', label: SITE_CONTENT.nav.bikes, exact: false },
  { path: '/visit', label: SITE_CONTENT.nav.visit, exact: false },
  { path: '/booking', label: SITE_CONTENT.nav.booking, exact: false },
];
