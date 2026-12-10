import type { Station } from './types.ts';
import type { Network } from './network.ts';
import { estimateRideMinutes, quoteFare } from './fare.ts';
import { CO2_CAR_KG_PER_PKM, CO2_METRO_KG_PER_PKM } from './stats.ts';
import { formatHm } from './schedule.ts';

export interface TimelineStop {
  station: Station;
  /** Minutes since local midnight (estimated). */
  minutes: number;
  time: string;
  isOrigin: boolean;
  isDestination: boolean;
}

/** Estimated arrival time at every stop for a train leaving `fromId` at `departureMinutes`. */
export function tripTimeline(net: Network, fromId: string, toId: string, departureMinutes: number): TimelineStop[] {
  return net.stationsBetween(fromId, toId).map((station, i, all) => {
    const m = departureMinutes + estimateRideMinutes(net, fromId, station.id);
    return { station, minutes: m, time: formatHm(m), isOrigin: i === 0, isDestination: i === all.length - 1 };
  });
}

/**
 * Transparent assumptions for the trip summary. Road speed: Dhaka peak-hour traffic has been
 * measured at roughly 5–7 km/h (BUET 2020: 6.5 km/h; TBS 2025: 4.8 km/h). We use 7 km/h — the
 * optimistic end — and a 1.2 road-detour factor, so "time saved" is a conservative estimate.
 */
export const ROAD_SPEED_KMH = 7;
export const ROAD_DETOUR = 1.2;
export const IMPACT_METHOD =
  'Road time = metro distance × 1.2 ÷ 7 km/h (Dhaka peak traffic is measured at 5–7 km/h). CO₂ = km × (0.12 − 0.03) kg per passenger-km. Estimates only.';

export interface TripImpact {
  km: number;
  rideMinutes: number;
  roadMinutes: number;
  minutesSaved: number;
  co2SavedKg: number;
  fareBdt: number;
  savedWithCardBdt: number;
  method: string;
}

export function tripImpact(net: Network, fromId: string, toId: string, product: 'sjt' | 'mrt-pass' | 'rapid-pass', actualMinutes?: number): TripImpact {
  const q = quoteFare(net, fromId, toId);
  const ride = actualMinutes && actualMinutes > 0 ? actualMinutes : q.estimatedMinutes;
  const road = Math.round(((q.distanceKm * ROAD_DETOUR) / ROAD_SPEED_KMH) * 60);
  const paid = q.products.find((p) => p.product.id === product)?.fareBdt ?? q.baseFareBdt;
  return {
    km: q.distanceKm,
    rideMinutes: ride,
    roadMinutes: road,
    minutesSaved: Math.max(0, road - ride),
    co2SavedKg: Math.round(q.distanceKm * (CO2_CAR_KG_PER_PKM - CO2_METRO_KG_PER_PKM) * 10) / 10,
    fareBdt: paid,
    savedWithCardBdt: Math.round((q.baseFareBdt - paid) * 100) / 100,
    method: IMPACT_METHOD,
  };
}

/** Metro Passport: which stations a trip stamps (both ends), and progress over the operational line. */
export function passportProgress(net: Network, stamps: Record<string, string>): { stamped: number; total: number; complete: boolean } {
  const total = net.stations.length;
  const stamped = net.stations.filter((s) => stamps[s.id]).length;
  return { stamped, total, complete: stamped === total };
}

export function newStampsForTrip(stamps: Record<string, string>, fromId: string, toId: string): string[] {
  return [fromId, toId].filter((id, i, a) => !stamps[id] && a.indexOf(id) === i);
}
