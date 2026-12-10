import type { Network } from './network.ts';
import { baseFare } from './fare.ts';

export interface TripRecord {
  id: string;
  fromId: string;
  toId: string;
  at: string; // ISO
  paidBdt: number | null;
  product: string;
  minutes?: number;
}

export interface CommuteStats {
  month: string; // YYYY-MM
  trips: number;
  spentBdt: number;
  savedVsSingleTicketBdt: number;
  kmTravelled: number;
  topStations: { stationId: string; visits: number }[];
  topRoutes: { fromId: string; toId: string; count: number }[];
  averageMinutes: number | null;
  co2AvoidedKg: number;
  co2Method: string;
}

/**
 * CO₂ comparison factors (kg per passenger-km). Transparent, conservative assumptions:
 * a petrol car with 1.5 occupants vs an electric metro on a gas-heavy grid. Shown to users
 * with this method string so they can judge it.
 */
export const CO2_CAR_KG_PER_PKM = 0.12;
export const CO2_METRO_KG_PER_PKM = 0.03;
export const CO2_METHOD = 'km travelled × (0.12 − 0.03) kg CO₂ per passenger-km (car with 1.5 occupants vs metro). Indicative only.';

export function computeStats(net: Network, trips: TripRecord[], month: string): CommuteStats {
  const inMonth = trips.filter((t) => t.at.startsWith(month));
  const stationVisits = new Map<string, number>();
  const routes = new Map<string, number>();
  let spent = 0, saved = 0, km = 0, minutesSum = 0, minutesN = 0;
  for (const t of inMonth) {
    let base = 0;
    try {
      base = baseFare(net.dataset, t.fromId, t.toId);
      km += net.distanceKm(t.fromId, t.toId);
    } catch {
      /* station no longer in dataset — skip distance */
    }
    const paid = t.paidBdt ?? base;
    spent += paid;
    saved += Math.max(0, base - paid);
    for (const s of [t.fromId, t.toId]) stationVisits.set(s, (stationVisits.get(s) ?? 0) + 1);
    const key = `${t.fromId}>${t.toId}`;
    routes.set(key, (routes.get(key) ?? 0) + 1);
    if (t.minutes) {
      minutesSum += t.minutes;
      minutesN++;
    }
  }
  const round = (n: number) => Math.round(n * 10) / 10;
  return {
    month,
    trips: inMonth.length,
    spentBdt: round(spent),
    savedVsSingleTicketBdt: round(saved),
    kmTravelled: round(km),
    topStations: [...stationVisits].map(([stationId, visits]) => ({ stationId, visits })).sort((a, b) => b.visits - a.visits).slice(0, 3),
    topRoutes: [...routes]
      .map(([k, count]) => {
        const [fromId, toId] = k.split('>');
        return { fromId, toId, count };
      })
      .sort((a, b) => b.count - a.count)
      .slice(0, 3),
    averageMinutes: minutesN ? Math.round(minutesSum / minutesN) : null,
    co2AvoidedKg: round(km * (CO2_CAR_KG_PER_PKM - CO2_METRO_KG_PER_PKM)),
    co2Method: CO2_METHOD,
  };
}
