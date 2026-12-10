import type { LatLon, Station } from './types.ts';
import type { Network } from './network.ts';
import { haversineM, projectOnSegment } from './geo.ts';

/**
 * Passenger journey tracking. This uses the PASSENGER'S PHONE GPS only — it says where the
 * phone is along the route, never where any train is.
 */
export interface TrackState {
  onRoute: boolean;
  /** Index of the last station passed (in travel order). */
  passedIndex: number;
  nextStation: Station | null;
  destination: Station;
  stopsRemaining: number;
  metersToDestination: number;
  progress: number; // 0..1
  arrived: boolean;
  approaching: boolean;
  offRouteMeters: number;
}

export const OFF_ROUTE_THRESHOLD_M = 400;
export const APPROACH_THRESHOLD_M = 900;
export const ARRIVED_THRESHOLD_M = 150;

export function trackPosition(net: Network, fromId: string, toId: string, p: LatLon): TrackState {
  const path = net.stationsBetween(fromId, toId);
  const destination = path[path.length - 1];
  let best = { seg: 0, t: 0, d: Infinity };
  for (let i = 0; i < path.length - 1; i++) {
    const { t, distanceM } = projectOnSegment(p, path[i], path[i + 1]);
    if (distanceM < best.d) best = { seg: i, t, d: distanceM };
  }
  if (path.length === 1) best = { seg: 0, t: 1, d: haversineM(p, path[0]) };
  const passedIndex = best.t > 0.85 ? best.seg + 1 : best.seg;
  const segLens = path.slice(1).map((s, i) => haversineM(path[i], s));
  const total = segLens.reduce((a, b) => a + b, 0) || 1;
  const travelled = segLens.slice(0, best.seg).reduce((a, b) => a + b, 0) + (segLens[best.seg] ?? 0) * best.t;
  const metersToDestination = Math.round(haversineM(p, destination));
  const nextIdx = Math.min(passedIndex + 1, path.length - 1);
  return {
    onRoute: best.d <= OFF_ROUTE_THRESHOLD_M,
    passedIndex,
    nextStation: passedIndex >= path.length - 1 ? null : path[nextIdx],
    destination,
    stopsRemaining: Math.max(0, path.length - 1 - passedIndex),
    metersToDestination,
    progress: Math.min(1, Math.max(0, travelled / total)),
    arrived: metersToDestination <= ARRIVED_THRESHOLD_M,
    approaching: metersToDestination <= APPROACH_THRESHOLD_M,
    offRouteMeters: Math.round(best.d),
  };
}
