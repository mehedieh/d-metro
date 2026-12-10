import type { LatLon, Line, MetroDataset, Station } from './types.ts';
import { haversineM } from './geo.ts';

export type Direction = 'southbound' | 'northbound';

export interface Network {
  dataset: MetroDataset;
  line: Line;
  /** Operational stations in route order (north → south). */
  stations: Station[];
  /** Planned / under-construction stations. Never used for routing or fares. */
  plannedStations: Station[];
  byId: Map<string, Station>;
  indexOf(id: string): number;
  /** Approximate km from Uttara North, scaled so the total equals the official line length. */
  chainageKm: number[];
  distanceKm(fromId: string, toId: string): number;
  stopsBetween(fromId: string, toId: string): number;
  stationsBetween(fromId: string, toId: string): Station[];
  direction(fromId: string, toId: string): Direction;
  nearest(p: LatLon, limit?: number): { station: Station; meters: number }[];
  stationByCardCode(code: number): Station | undefined;
}

export class NetworkError extends Error {}

export function createNetwork(dataset: MetroDataset, lineId = 'mrt6'): Network {
  const line = dataset.lines.find((l) => l.id === lineId);
  if (!line) throw new NetworkError(`Line ${lineId} not found`);
  const byId = new Map(dataset.stations.map((s) => [s.id, s] as const));

  const stations = line.stationIds.map((id) => {
    const s = byId.get(id);
    if (!s) throw new NetworkError(`Station ${id} missing from dataset`);
    if (s.status !== 'operational') throw new NetworkError(`Station ${id} is listed on the route but is not operational`);
    return s;
  });
  const plannedStations = line.plannedStationIds
    .map((id) => byId.get(id))
    .filter((s): s is Station => !!s && s.status !== 'operational');

  const index = new Map(stations.map((s, i) => [s.id, i] as const));
  const indexOf = (id: string): number => {
    const i = index.get(id);
    if (i === undefined) throw new NetworkError(`Unknown or non-operational station: ${id}`);
    return i;
  };

  // Chainage: geodesic segment lengths scaled to the official route length.
  const raw = [0];
  for (let i = 1; i < stations.length; i++) raw.push(raw[i - 1] + haversineM(stations[i - 1], stations[i]) / 1000);
  const scale = line.officialLengthKm / raw[raw.length - 1];
  const chainageKm = raw.map((km) => Math.round(km * scale * 100) / 100);

  const network: Network = {
    dataset,
    line,
    stations,
    plannedStations,
    byId,
    indexOf,
    chainageKm,
    distanceKm: (a, b) => Math.round(Math.abs(chainageKm[indexOf(b)] - chainageKm[indexOf(a)]) * 10) / 10,
    stopsBetween: (a, b) => Math.abs(indexOf(b) - indexOf(a)),
    stationsBetween(a, b) {
      const i = indexOf(a), j = indexOf(b);
      return i <= j ? stations.slice(i, j + 1) : stations.slice(j, i + 1).reverse();
    },
    direction: (a, b) => (indexOf(b) > indexOf(a) ? 'southbound' : 'northbound'),
    nearest(p, limit = 3) {
      return stations
        .map((station) => ({ station, meters: Math.round(haversineM(p, station)) }))
        .sort((x, y) => x.meters - y.meters)
        .slice(0, limit);
    },
    stationByCardCode(code) {
      const id = dataset.cardStationCodes[String(code)];
      return id ? byId.get(id) : undefined;
    },
  };
  return network;
}

/** Structural validation used by tests, the sync layer and the admin publish function. */
export function validateDataset(ds: MetroDataset): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const s of ds.stations) {
    if (ids.has(s.id)) errors.push(`duplicate station id ${s.id}`);
    ids.add(s.id);
    if (!(s.lat > 23 && s.lat < 25 && s.lon > 89.5 && s.lon < 91.5)) errors.push(`station ${s.id} coordinates out of range`);
    if (!s.name.en || !s.name.bn) errors.push(`station ${s.id} missing a name translation`);
  }
  const f = ds.fares;
  const n = f.stationOrder.length;
  if (f.matrixBdt.length !== n) errors.push('fare matrix row count mismatch');
  f.matrixBdt.forEach((row, i) => {
    if (row.length !== n) errors.push(`fare row ${i} length mismatch`);
    row.forEach((v, j) => {
      if (i === j && v !== 0) errors.push(`fare diagonal ${i} not zero`);
      if (i !== j && (v < f.basis.minimumBdt || v > f.basis.maximumBdt)) errors.push(`fare ${i}->${j} outside min/max`);
      if (f.matrixBdt[j] && f.matrixBdt[j][i] !== v) errors.push(`fare ${i}->${j} not symmetric`);
    });
  });
  for (const id of f.stationOrder) if (!ids.has(id)) errors.push(`fare station ${id} unknown`);
  for (const line of ds.lines) for (const id of line.stationIds) if (!ids.has(id)) errors.push(`line station ${id} unknown`);
  const referenced = new Set<string>();
  ds.lines.forEach((l) => l.sources.forEach((s) => referenced.add(s)));
  f.sources.forEach((s) => referenced.add(s));
  ds.schedule.sources.forEach((s) => referenced.add(s));
  ds.stations.forEach((s) => referenced.add(s.coordSource));
  for (const s of referenced) if (!ds.sources[s]) errors.push(`source ${s} referenced but not defined`);
  return errors;
}
