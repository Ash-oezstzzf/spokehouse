export type ServiceCategory = 'quick' | 'service' | 'wheels' | 'ebike' | 'fitting';

export interface Service {
  /** kebab-case, used in `?service=` */
  id: string;
  category: ServiceCategory;
  name: string;
  description: string;
  includes: readonly string[];
  /** whole pounds */
  pricePounds: number;
  /** true -> "from £95" */
  priceFrom: boolean;
  duration: string;
  /** shown on home */
  popular?: boolean;
}

export type BikeStatus = 'available' | 'reserved';
export type BikeCondition = 'very-good' | 'good' | 'used';
export type BikeIllustrationStyle = 'town' | 'road' | 'gravel' | 'ebike' | 'kids';

export interface RefurbishedBike {
  id: string;
  name: string;
  type: string;
  year: number;
  frameSize: string;
  wheelSize: string;
  gears: string;
  brakes: string;
  weightKg: number;
  condition: BikeCondition;
  pricePounds: number;
  status: BikeStatus;
  description: string;
  /** frameColor is a CSS colour value built from design tokens, e.g. `var(--c-accent)` */
  illustration: { style: BikeIllustrationStyle; frameColor: string };
}

/** 0 = Sunday (JS convention) */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** 'HH:mm', 24h, Europe/London local time */
export interface OpeningPeriod {
  open: string;
  close: string;
}
/** null = closed */
export type OpeningHours = Record<Weekday, OpeningPeriod | null>;

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export type BikeType = 'town' | 'road' | 'mountain' | 'gravel' | 'ebike' | 'kids' | 'cargo' | 'other';
export const BIKE_TYPES: Record<BikeType, string> = {
  town: 'Town / everyday bike',
  road: 'Road bike',
  mountain: 'Mountain bike',
  gravel: 'Gravel bike',
  ebike: 'E-bike',
  kids: "Kids' bike",
  cargo: 'Cargo bike',
  other: 'Other',
};

export interface BookingRequest {
  name: string;
  email: string;
  phone: string;
  service: string;
  bikeType: BikeType;
  /** 'YYYY-MM-DD' */
  date: string;
  slot: 'morning' | 'afternoon';
  message: string;
  consent: boolean;
  /** Refurbished bike id for a test ride (from `?bike=`), so the server can check it is still available. */
  bikeId?: string;
}

export interface OpenStatus {
  /** closing-soon = under 30 min to close */
  state: 'open' | 'closing-soon' | 'closed';
  /** closing time when open ('HH:mm') */
  until?: string;
  nextOpenDay?: Weekday;
  /** 'HH:mm' */
  nextOpenTime?: string;
  isToday?: boolean;
  isTomorrow?: boolean;
}
