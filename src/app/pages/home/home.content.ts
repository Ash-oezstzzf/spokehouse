/** Home page copy (plan §2.2). Interpolate `{count}` with `fill()`. */
export const HOME_CONTENT = {
  hero: {
    figure: 'Fig. 01 — Side elevation',
    eyebrow: 'Bike repair workshop in Millbrook',
    title: "Broken bike? We'll get you rolling again.",
    lead: 'Two mechanics, fair fixed prices and short waits. We can often fix a puncture while you wait.',
    address: '14 Foundry Lane, Millbrook',
    addressLabel: 'Address',
  },
  popular: {
    label: 'Fig. 02 — Prices',
    title: 'Most requested',
    all: 'All services and prices',
  },
  steps: {
    label: 'Fig. 03 — Process',
    title: 'How it works',
    items: [
      {
        title: 'Request',
        text: "Fill in the form or give us a ring. We'll confirm your slot within one working day.",
      },
      {
        title: 'Drop off',
        text: 'Bring your bike in on the day. We look at it together and quote the price before we start.',
      },
      {
        title: 'Pick up',
        text: "We'll call as soon as it's ready. Pay by card, contactless or cash.",
      },
    ],
  },
  bikes: {
    label: 'Fig. 04 — For sale',
    title: 'Refurbished in our workshop',
    text: 'Checked second-hand bikes with a 6-month warranty. {count} available right now.',
    link: 'See refurbished bikes',
    countUnit: 'in stock',
    perksLabel: 'Every refurbished bike comes with',
    perks: ['Workshop checked', '6-month warranty', 'Free basic service after 3 months'],
  },
  visit: {
    label: 'Fig. 05 — Find us',
    title: 'Opening hours & address',
    link: 'Directions and more about us',
    hoursCaption: 'Opening hours',
  },
} as const;
