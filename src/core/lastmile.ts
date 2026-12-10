import type { InfoState, LatLon } from './types.ts';
import { DETOUR_FACTOR, haversineM, WALK_SPEED_M_PER_MIN } from './geo.ts';

export type LegMode = 'walk' | 'rickshaw' | 'cng' | 'bus';

/**
 * Speed and wait assumptions for Dhaka street traffic. These are transparent D-Metro
 * modelling assumptions, not measured data, so every leg built from them is "estimated".
 * Prices are deliberately absent: rickshaw fares are negotiated and CNG meters are rarely
 * used, so D-Metro does not invent a price. An administrator can publish verified ranges.
 */
export const MODE_ASSUMPTIONS: Record<LegMode, { metersPerMinute: number; overheadMinutes: number; maxMeters: number; minMeters: number }> = {
  walk: { metersPerMinute: WALK_SPEED_M_PER_MIN, overheadMinutes: 0, maxMeters: 2500, minMeters: 0 },
  rickshaw: { metersPerMinute: 140, overheadMinutes: 3, maxMeters: 4000, minMeters: 400 },
  cng: { metersPerMinute: 250, overheadMinutes: 6, maxMeters: 25000, minMeters: 1500 },
  bus: { metersPerMinute: 200, overheadMinutes: 10, maxMeters: 25000, minMeters: 2000 },
};

export interface PriceRange {
  minBdt: number;
  maxBdt: number;
  source: string;
}

export interface Leg {
  mode: LegMode;
  meters: number;
  minutes: number;
  /** Null when no verified price exists. The UI must say "price not available", never guess. */
  price: PriceRange | null;
  state: InfoState;
  /** True when meters came from a routing engine rather than straight-line × detour factor. */
  routed: boolean;
}

export function buildLeg(
  mode: LegMode,
  from: LatLon,
  to: LatLon,
  opts: { routedMeters?: number; prices?: Partial<Record<LegMode, PriceRange>> } = {},
): Leg {
  const a = MODE_ASSUMPTIONS[mode];
  const routed = typeof opts.routedMeters === 'number';
  const meters = Math.round(routed ? (opts.routedMeters as number) : haversineM(from, to) * DETOUR_FACTOR);
  return {
    mode,
    meters,
    minutes: Math.max(1, Math.round(a.overheadMinutes + meters / a.metersPerMinute)),
    price: opts.prices?.[mode] ?? null,
    state: 'estimated',
    routed,
  };
}

/** Modes that make sense for a given distance, cheapest-effort first. */
export function candidateModes(meters: number): LegMode[] {
  return (Object.keys(MODE_ASSUMPTIONS) as LegMode[]).filter(
    (m) => meters >= MODE_ASSUMPTIONS[m].minMeters && meters <= MODE_ASSUMPTIONS[m].maxMeters,
  );
}

export function legOptions(from: LatLon, to: LatLon, routedWalkMeters?: number, prices?: Partial<Record<LegMode, PriceRange>>): Leg[] {
  const straight = haversineM(from, to) * DETOUR_FACTOR;
  const modes = candidateModes(routedWalkMeters ?? straight);
  if (modes.length === 0) modes.push('cng');
  return modes.map((m) => buildLeg(m, from, to, { routedMeters: m === 'walk' ? routedWalkMeters : undefined, prices }));
}

/** The leg D-Metro suggests by default: walk when reasonable, otherwise the fastest option. */
export function preferredLeg(options: Leg[]): Leg {
  const walk = options.find((l) => l.mode === 'walk');
  if (walk && walk.meters <= 1200) return walk;
  return [...options].sort((a, b) => a.minutes - b.minutes)[0];
}
