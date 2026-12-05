import { BikeCondition, RefurbishedBike } from './models';

export const BIKE_CONDITIONS: Record<BikeCondition, string> = {
  'very-good': 'Very good',
  good: 'Good',
  used: 'Signs of use',
};

export const BIKES: readonly RefurbishedBike[] = [
  {
    id: 'foundry',
    name: 'The Foundry',
    type: 'Town bike',
    year: 2017,
    frameSize: 'M (54 cm)',
    wheelSize: '700c',
    gears: '7-speed hub',
    brakes: 'Roller brakes',
    weightKg: 15.8,
    condition: 'very-good',
    pricePounds: 395,
    status: 'available',
    description: 'A classic everyday bike with lights, rack and new tyres.',
    illustration: { style: 'town', frameColor: 'var(--c-line)' },
  },
  {
    id: 'ridgeway',
    name: 'The Ridgeway',
    type: 'Gravel bike',
    year: 2021,
    frameSize: 'L (56 cm)',
    wheelSize: '700c',
    gears: '2×10',
    brakes: 'Hydraulic disc',
    weightKg: 10.4,
    condition: 'very-good',
    pricePounds: 850,
    status: 'available',
    description: 'New chain and cassette, set up tubeless.',
    illustration: { style: 'gravel', frameColor: 'var(--c-accent)' },
  },
  {
    id: 'millrace',
    name: 'The Millrace',
    type: 'Steel road bike',
    year: 1989,
    frameSize: 'L (58 cm)',
    wheelSize: '700c',
    gears: '2×7',
    brakes: 'Rim brakes',
    weightKg: 10.9,
    condition: 'used',
    pricePounds: 495,
    status: 'available',
    description: 'Lugged steel frame, fresh bearings, original paint with patina.',
    illustration: { style: 'road', frameColor: 'var(--c-text)' },
  },
  {
    id: 'canal',
    name: 'The Towpath',
    type: 'Electric hybrid',
    year: 2020,
    frameSize: 'M (52 cm)',
    wheelSize: '700c',
    gears: '10-speed, 500 Wh mid-drive',
    brakes: 'Hydraulic disc',
    weightKg: 24.5,
    condition: 'good',
    pricePounds: 1450,
    status: 'reserved',
    description: 'Battery tested at 88% capacity, 1,300 miles ridden.',
    illustration: { style: 'ebike', frameColor: 'var(--c-ok)' },
  },
  {
    id: 'sprocket',
    name: 'Little Sprocket',
    type: "Kids' bike",
    year: 2019,
    frameSize: '20" wheel',
    wheelSize: '20"',
    gears: '6-speed',
    brakes: 'V-brakes',
    weightKg: 10.2,
    condition: 'good',
    pricePounds: 160,
    status: 'available',
    description: 'For kids aged about 6 to 9, with new brake pads.',
    illustration: { style: 'kids', frameColor: 'var(--c-bad)' },
  },
];

export const AVAILABLE_BIKE_COUNT: number = BIKES.filter((b) => b.status === 'available').length;

/**
 * Applies live availability (bike id → status from the database) to the built-in list. Bikes that
 * are missing or not available/reserved (sold) are left out. An empty map means "no data": the
 * list is returned unchanged.
 */
export function withAvailability(
  bikes: readonly RefurbishedBike[],
  statuses: ReadonlyMap<string, string>,
): readonly RefurbishedBike[] {
  if (!statuses.size) return bikes;
  return bikes.flatMap((bike) => {
    const status = statuses.get(bike.id);
    return status === 'available' || status === 'reserved' ? [{ ...bike, status }] : [];
  });
}

export function findBike(id: string | null | undefined): RefurbishedBike | undefined {
  return id ? BIKES.find((b) => b.id === id) : undefined;
}
