import type { LatLon, Station } from './types.ts';
import type { Direction, Network } from './network.ts';
import { quoteFare, type FareQuote } from './fare.ts';
import { legOptions, preferredLeg, type Leg, type LegMode, type PriceRange } from './lastmile.ts';
import { haversineM } from './geo.ts';

export interface PlanInput {
  origin: LatLon;
  destination: LatLon;
  /** Average wait at the platform; half the typical headway. */
  averageWaitMinutes?: number;
  candidatesPerEnd?: number;
  prices?: Partial<Record<LegMode, PriceRange>>;
  /** Optional routed walking distances from a routing provider, keyed `${lat},${lon}->${stationId}`. */
  routedWalk?: (from: LatLon, to: LatLon) => number | undefined;
}

export interface JourneyPlan {
  boarding: Station;
  alighting: Station;
  direction: Direction;
  fare: FareQuote;
  access: Leg;
  accessOptions: Leg[];
  egress: Leg;
  egressOptions: Leg[];
  waitMinutes: number;
  rideMinutes: number;
  totalMinutes: number;
  /** Fare for the metro part only; last-mile prices are added only if verified. */
  knownCostBdt: number;
  costComplete: boolean;
}

export interface PlanResult {
  best: JourneyPlan | null;
  alternatives: JourneyPlan[];
  /** Set when walking or a direct ride clearly beats the metro (e.g. both ends near one station). */
  metroNotUseful: { reason: 'same-station' | 'too-close'; directLeg: Leg } | null;
}

const legCost = (l: Leg) => (l.price ? l.price.minBdt : 0);

export function planJourney(net: Network, input: PlanInput): PlanResult {
  const wait = input.averageWaitMinutes ?? 4;
  const k = input.candidatesPerEnd ?? 3;
  const startCands = net.nearest(input.origin, k);
  const endCands = net.nearest(input.destination, k);
  const directOptions = legOptions(input.origin, input.destination, undefined, input.prices);
  const directLeg = preferredLeg(directOptions);

  if (startCands[0].station.id === endCands[0].station.id && haversineM(input.origin, input.destination) < 3000) {
    return { best: null, alternatives: [], metroNotUseful: { reason: 'same-station', directLeg } };
  }

  const plans: JourneyPlan[] = [];
  for (const s of startCands) {
    for (const e of endCands) {
      if (s.station.id === e.station.id) continue;
      const accessOptions = legOptions(input.origin, s.station, input.routedWalk?.(input.origin, s.station), input.prices);
      const egressOptions = legOptions(e.station, input.destination, input.routedWalk?.(e.station, input.destination), input.prices);
      const access = preferredLeg(accessOptions);
      const egress = preferredLeg(egressOptions);
      const fare = quoteFare(net, s.station.id, e.station.id);
      const total = access.minutes + wait + fare.estimatedMinutes + egress.minutes;
      plans.push({
        boarding: s.station,
        alighting: e.station,
        direction: net.direction(s.station.id, e.station.id),
        fare,
        access,
        accessOptions,
        egress,
        egressOptions,
        waitMinutes: wait,
        rideMinutes: fare.estimatedMinutes,
        totalMinutes: total,
        knownCostBdt: fare.baseFareBdt + legCost(access) + legCost(egress),
        costComplete: (access.mode === 'walk' || !!access.price) && (egress.mode === 'walk' || !!egress.price),
      });
    }
  }
  plans.sort((a, b) => a.totalMinutes - b.totalMinutes || a.fare.baseFareBdt - b.fare.baseFareBdt);
  const best = plans[0] ?? null;
  const metroNotUseful =
    best && directLeg.minutes + 2 < best.totalMinutes && directLeg.mode === 'walk'
      ? { reason: 'too-close' as const, directLeg }
      : null;
  // Alternatives: distinct boarding/alighting pairs within 10 minutes of the best.
  const alternatives = plans.slice(1).filter((p) => best && p.totalMinutes - best.totalMinutes <= 10).slice(0, 3);
  return { best, alternatives, metroNotUseful };
}
