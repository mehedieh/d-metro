// Domain types for the D-Metro dataset. Pure TypeScript (erasable syntax only) so the
// same files run in React Native (Metro) and in Node's test runner without a build step.

export type Lang = 'en' | 'bn';
export type Localized = { en: string; bn: string };

export type StationStatus = 'operational' | 'under-construction' | 'planned' | 'closed';
export type Reliability =
  | 'official'
  | 'secondary-reporting-official'
  | 'secondary'
  | 'community'
  | 'unverified';

export interface Source {
  title: string;
  url: string | null;
  reliability: Reliability;
  lastVerified: string;
}

export interface Station {
  id: string;
  code: string;
  seq: number;
  cardCode: number | null;
  status: StationStatus;
  opened: string | null;
  expectedOpening?: string;
  expectedOpeningSource?: string;
  name: Localized;
  lat: number;
  lon: number;
  coordSource: string;
  areas: string[];
  facilities: string[];
  facilitiesVerified: boolean;
  exits?: StationExit[];
}

export interface StationExit {
  id: string;
  label: string;
  lat?: number;
  lon?: number;
  side?: string;
  verified: boolean;
}

export interface Line {
  id: string;
  code: string;
  name: Localized;
  color: string;
  status: StationStatus;
  officialLengthKm: number;
  endToEndMinutes: number;
  directions: { southbound: Localized; northbound: Localized };
  stationIds: string[];
  plannedStationIds: string[];
  sources: string[];
}

export interface FareProduct {
  id: 'sjt' | 'mrt-pass' | 'rapid-pass' | string;
  kind: 'single-journey' | 'stored-value';
  name: Localized;
  discountPercent: number;
  notes: Localized;
  sources: string[];
}

export interface Concession {
  id: string;
  name: Localized;
  discountPercent: number;
  appliesTo: string[];
  effectiveFrom: string | null;
  active: boolean;
  requirement: Localized;
  roundingConfirmed: boolean;
  sources: string[];
}

export interface FareTable {
  version: string;
  effectiveFrom: string;
  basis: { perKmBdt: number; minimumBdt: number; maximumBdt: number; rounding: string };
  verification: string;
  verificationNote: string;
  sources: string[];
  stationOrder: string[];
  matrixBdt: number[][];
  products: FareProduct[];
  concessions: Concession[];
  rules: { id: string; text: Localized; sources: string[] }[];
}

export interface HeadwayBand {
  from: string;
  to: string;
  minutes: number;
}

export interface DayType {
  days: number[];
  southbound: { first: string; last: string };
  northbound: { first: string; last: string };
  headways: HeadwayBand[];
}

export interface Schedule {
  verification: string;
  lastVerified: string;
  note: Localized;
  sources: string[];
  dayTypes: Record<string, DayType>;
  cardHolderEarlyAccess: boolean;
  exceptions: { date: string; note: Localized; sources: string[] }[];
}

export interface Landmark {
  stationId: string;
  name: Localized;
  category: PlaceCategory;
}

export type PlaceCategory =
  | 'education'
  | 'shopping'
  | 'healthcare'
  | 'food'
  | 'government'
  | 'tourism'
  | 'essentials';

export interface MetroDataset {
  schemaVersion: number;
  dataVersion: string;
  generatedAt: string;
  network: { id: string; name: Localized; operator: Localized; timezone: string; currency: string };
  lines: Line[];
  stations: Station[];
  cardStationCodes: Record<string, string>;
  fares: FareTable;
  schedule: Schedule;
  landmarks: { verification: string; note: string; items: Landmark[] };
  official: {
    rechargePortal: string;
    rapidPassHome: string;
    rapidPassAndroidPackage: string;
    rapidPassPlayStore: string;
    rechargePoints: string;
    usageGuidelines: string;
    dmtcl: string;
    dtca: string;
    dtcaHotlines: string[];
    rechargeLimits: { minBdt: number; maxBdt: number; note: Localized; sources: string[] };
    emergency: { label: Localized; number: string }[];
  };
  sources: Record<string, Source>;
}

export interface LatLon {
  lat: number;
  lon: number;
}

/** How trustworthy a displayed value is. Every UI surface must show one of these. */
export type InfoState = 'official-live' | 'estimated' | 'cached' | 'manual' | 'unavailable';
