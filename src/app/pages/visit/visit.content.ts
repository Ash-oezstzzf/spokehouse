/** Copy for the About & visit page (plan §2.6). British English. */

export type TravelMode = 'bus' | 'train' | 'bike' | 'car';

export interface Direction {
  mode: TravelMode;
  label: string;
  text: string;
}

export interface TeamMember {
  name: string;
  initials: string;
  role: string;
}

export interface MapKeyItem {
  /** Number drawn on the map next to the landmark. */
  n: number;
  name: string;
  detail: string;
}

export const VISIT_CONTENT = {
  label: 'Fig. 05 / Visit',
  title: 'About & visit',
  intro:
    "Where to find us, when we're open, and the two people who'll look after your bike.",
  callUs: 'Call us',
  callUsAria: 'Call us on 020 7946 0321',
  directionsLink: 'How to get here',
  facts: {
    label: 'Job sheet · Workshop',
    items: [
      { term: 'Address', value: '14 Foundry Lane, Millbrook' },
      { term: 'Opened', value: '2019' },
      { term: 'Mechanics', value: '2' },
      { term: 'Access', value: 'Step-free' },
    ],
  },
  story: {
    label: 'Fig. 05.1 / Who we are',
    title: 'Two mechanics, one workshop',
    p1: 'Spokehouse opened in 2019 in an old print works on Foundry Lane. We fix everyday bikes, road bikes and e-bikes – honestly, quickly, and at prices you know before we start.',
    p2: 'If it can be repaired, we repair it. And bikes nobody rides any more get a second life as refurbished bikes.',
    teamTitle: 'The team',
    team: [
      { name: 'Hannah Price', initials: 'HP', role: 'Mechanic, wheel building and bike fitting' },
      { name: 'Sam Okafor', initials: 'SO', role: 'Mechanic, e-bikes and refurbished bikes' },
    ] as readonly TeamMember[],
  },
  contact: {
    label: 'Fig. 05.2 / Address',
    title: 'Address & contact',
    phoneLabel: 'Phone',
    emailLabel: 'Email',
    emailButton: 'Email us',
  },
  hours: {
    label: 'Fig. 05.3 / Hours',
    title: 'Opening hours',
    today: 'today',
    holidays: 'Closed on bank holidays.',
  },
  directions: {
    label: 'Fig. 05.4 / Directions',
    title: 'How to get here',
    items: [
      { mode: 'bus', label: 'By bus', text: "Routes 12 and 21 stop at Foundry Lane, 2 minutes' walk." },
      {
        mode: 'train',
        label: 'By train',
        text: 'Millbrook station is a 10-minute walk – head down Station Road and turn left at the canal bridge.',
      },
      { mode: 'bike', label: 'By bike', text: 'Racks right outside the door.' },
      {
        mode: 'car',
        label: 'By car',
        text: "Free 30-minute bays on Foundry Lane; you're welcome to pull into the yard to unload.",
      },
    ] as readonly Direction[],
    fictional: "Millbrook is a made-up town, so there's no real map link.",
  },
  map: {
    label: 'Schematic map: Spokehouse on Foundry Lane, between the canal and Millbrook station.',
    keyTitle: 'Map key',
    walk: '10 min walk',
    scale: '100 m',
    key: [
      { n: 1, name: 'Spokehouse', detail: '14 Foundry Lane, north side, with bike racks and a yard' },
      { n: 2, name: 'Bus stop Foundry Lane', detail: 'routes 12 and 21, 2 minutes west of us' },
      { n: 3, name: 'Millbrook station', detail: 'at the top of Station Road' },
      { n: 4, name: 'Canal bridge', detail: 'turn left (east) here onto Foundry Lane' },
      { n: 5, name: 'Free 30-minute bays', detail: 'on Foundry Lane, opposite the workshop' },
    ] as readonly MapKeyItem[],
  },
  access: {
    label: 'Fig. 05.5 / Access',
    title: 'Accessibility',
    text: "The workshop is step-free and the door is 1 metre wide. We're happy to help carry bikes in.",
  },
  faq: {
    label: 'Fig. 05.6 / Questions',
    title: 'Frequently asked questions',
  },
} as const;
