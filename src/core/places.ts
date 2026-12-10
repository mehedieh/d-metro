import type { LatLon, PlaceCategory } from './types.ts';
import { estimateWalk, haversineM } from './geo.ts';

/** OpenStreetMap tag → D-Metro category. Order matters: first match wins. */
export const OSM_CATEGORY_RULES: { category: PlaceCategory; key: string; values: string[] }[] = [
  { category: 'healthcare', key: 'amenity', values: ['hospital', 'clinic', 'pharmacy', 'doctors'] },
  { category: 'healthcare', key: 'healthcare', values: ['hospital', 'clinic', 'laboratory', 'centre'] },
  { category: 'education', key: 'amenity', values: ['university', 'college', 'school', 'library'] },
  { category: 'shopping', key: 'shop', values: ['mall', 'supermarket', 'department_store', 'electronics', 'clothes', 'marketplace'] },
  { category: 'shopping', key: 'amenity', values: ['marketplace'] },
  { category: 'food', key: 'amenity', values: ['restaurant', 'cafe', 'fast_food', 'food_court'] },
  { category: 'food', key: 'shop', values: ['bakery'] },
  { category: 'government', key: 'office', values: ['government'] },
  { category: 'government', key: 'amenity', values: ['bank', 'townhall', 'courthouse', 'post_office', 'police'] },
  { category: 'tourism', key: 'tourism', values: ['museum', 'attraction', 'gallery', 'viewpoint'] },
  { category: 'tourism', key: 'historic', values: ['monument', 'memorial', 'building', 'archaeological_site'] },
  { category: 'tourism', key: 'leisure', values: ['park', 'garden'] },
  { category: 'essentials', key: 'amenity', values: ['atm', 'toilets', 'parking', 'fuel'] },
  { category: 'essentials', key: 'shop', values: ['convenience'] },
];

export const PLACE_CATEGORIES: PlaceCategory[] = ['education', 'shopping', 'healthcare', 'food', 'government', 'tourism', 'essentials'];

export interface Place {
  id: string;
  name: string;
  nameBn?: string;
  category: PlaceCategory;
  subtype: string;
  lat: number;
  lon: number;
  openingHours?: string;
  website?: string;
  meters: number;
  walkMinutes: number;
  source: 'openstreetmap';
}

export function categorize(tags: Record<string, string>): { category: PlaceCategory; subtype: string } | null {
  for (const r of OSM_CATEGORY_RULES) {
    const v = tags[r.key];
    if (v && r.values.includes(v)) return { category: r.category, subtype: v };
  }
  return null;
}

/** Overpass QL for named POIs around a point. */
export function buildOverpassQuery(center: LatLon, radiusM: number, categories: PlaceCategory[] = PLACE_CATEGORIES): string {
  const rules = OSM_CATEGORY_RULES.filter((r) => categories.includes(r.category));
  const byKey = new Map<string, Set<string>>();
  for (const r of rules) {
    const set = byKey.get(r.key) ?? new Set<string>();
    r.values.forEach((v) => set.add(v));
    byKey.set(r.key, set);
  }
  const around = `(around:${Math.round(radiusM)},${center.lat.toFixed(6)},${center.lon.toFixed(6)})`;
  const parts: string[] = [];
  for (const [key, values] of byKey) {
    const re = `^(${[...values].join('|')})$`;
    parts.push(`nwr["${key}"~"${re}"]["name"]${around};`);
  }
  return `[out:json][timeout:25];(${parts.join('')});out center tags qt 300;`;
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export function parseOverpass(json: { elements?: OverpassElement[] }, center: LatLon): Place[] {
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const el of json.elements ?? []) {
    const tags = el.tags ?? {};
    const name = tags['name:en'] || tags.name;
    if (!name) continue;
    const pos = el.center ?? (el.lat !== undefined && el.lon !== undefined ? { lat: el.lat, lon: el.lon } : null);
    if (!pos) continue;
    const cat = categorize(tags);
    if (!cat) continue;
    const dedupe = `${name.toLowerCase()}|${cat.category}`;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    const walk = estimateWalk(center, pos);
    out.push({
      id: `${el.type}/${el.id}`,
      name,
      nameBn: tags['name:bn'] || (tags.name !== name ? tags.name : undefined),
      category: cat.category,
      subtype: cat.subtype,
      lat: pos.lat,
      lon: pos.lon,
      openingHours: tags.opening_hours,
      website: tags.website,
      meters: Math.round(haversineM(center, pos)),
      walkMinutes: walk.minutes,
      source: 'openstreetmap',
    });
  }
  return out.sort((a, b) => a.meters - b.meters);
}

export type PlaceSort = 'distance' | 'name';
export function filterPlaces(places: Place[], opts: { categories?: PlaceCategory[]; query?: string; maxMeters?: number; sort?: PlaceSort }): Place[] {
  const q = opts.query?.trim().toLowerCase();
  const list = places.filter(
    (p) =>
      (!opts.categories?.length || opts.categories.includes(p.category)) &&
      (!opts.maxMeters || p.meters <= opts.maxMeters) &&
      (!q || p.name.toLowerCase().includes(q) || (p.nameBn ?? '').includes(q)),
  );
  return opts.sort === 'name' ? list.sort((a, b) => a.name.localeCompare(b.name)) : list.sort((a, b) => a.meters - b.meters);
}

// ---------- Bundled snapshot (fetched in CI, shipped in the APK) ----------

export interface SnapshotPlace {
  id: string;
  name: string;
  nameBn?: string;
  category: PlaceCategory;
  subtype: string;
  lat: number;
  lon: number;
  openingHours?: string;
}

export interface PlacesSnapshot {
  generatedAt: string | null;
  radiusM: number;
  stations: Record<string, SnapshotPlace[]>;
}

export function toSnapshotPlace(p: Place): SnapshotPlace {
  const s: SnapshotPlace = { id: p.id, name: p.name, category: p.category, subtype: p.subtype, lat: p.lat, lon: p.lon };
  if (p.nameBn) s.nameBn = p.nameBn;
  if (p.openingHours) s.openingHours = p.openingHours;
  return s;
}

/** Places for a station from the bundled snapshot, re-measured from the station and cut to the radius. */
export function placesFromSnapshot(snapshot: PlacesSnapshot, stationId: string, center: LatLon, radiusM: number): Place[] {
  return (snapshot.stations[stationId] ?? [])
    .map((p) => {
      const meters = Math.round(haversineM(center, p));
      return { ...p, meters, walkMinutes: estimateWalk(center, p).minutes, source: 'openstreetmap' as const };
    })
    .filter((p) => p.meters <= radiusM)
    .sort((a, b) => a.meters - b.meters);
}

// ---------- Corridor dataset: every categorised OSM place along MRT-6, bundled in the APK ----------
// Compact rows keep the file small: [osmId, name, nameBn, categoryIndex, subtype, lat, lon, openingHours]
export type CorridorRow = [string, string, string, number, string, number, number, string];

export interface CorridorPlaces {
  generatedAt: string | null;
  /** [west, south, east, north] */
  bbox: [number, number, number, number];
  categories: PlaceCategory[];
  items: CorridorRow[];
}

export function inCorridor(c: CorridorPlaces, p: LatLon, marginM = 0): boolean {
  const dLat = marginM / 111_000;
  const dLon = marginM / (111_000 * Math.cos((p.lat * Math.PI) / 180));
  const [w, s, e, n] = c.bbox;
  return p.lat >= s + dLat && p.lat <= n - dLat && p.lon >= w + dLon && p.lon <= e - dLon;
}

/** Instant, offline lookup of places within `radiusM` of any point inside the corridor. */
export function corridorPlacesNear(c: CorridorPlaces, center: LatLon, radiusM: number, limit = 400): Place[] {
  const dLat = radiusM / 111_000;
  const dLon = radiusM / (111_000 * Math.cos((center.lat * Math.PI) / 180));
  const out: Place[] = [];
  for (const [id, name, nameBn, cat, subtype, lat, lon, hours] of c.items) {
    if (Math.abs(lat - center.lat) > dLat || Math.abs(lon - center.lon) > dLon) continue; // cheap box pre-filter
    const p = { lat, lon };
    const meters = Math.round(haversineM(center, p));
    if (meters > radiusM) continue;
    out.push({
      id,
      name,
      nameBn: nameBn || undefined,
      category: c.categories[cat],
      subtype,
      lat,
      lon,
      openingHours: hours || undefined,
      meters,
      walkMinutes: estimateWalk(center, p).minutes,
      source: 'openstreetmap',
    });
  }
  return out.sort((a, b) => a.meters - b.meters).slice(0, limit);
}

export function toCorridorRow(p: Place, categories: PlaceCategory[]): CorridorRow {
  return [p.id, p.name, p.nameBn ?? '', categories.indexOf(p.category), p.subtype, Math.round(p.lat * 1e5) / 1e5, Math.round(p.lon * 1e5) / 1e5, p.openingHours ?? ''];
}

/** Overpass query for one bounding box tile. */
export function buildOverpassBboxQuery(bbox: [number, number, number, number]): string {
  const [w, s, e, n] = bbox;
  const byKey = new Map<string, Set<string>>();
  for (const r of OSM_CATEGORY_RULES) {
    const set = byKey.get(r.key) ?? new Set<string>();
    r.values.forEach((v) => set.add(v));
    byKey.set(r.key, set);
  }
  const box = `(${s},${w},${n},${e})`;
  const parts = [...byKey].map(([key, values]) => `nwr["${key}"~"^(${[...values].join('|')})$"]["name"]${box};`);
  return `[out:json][timeout:90];(${parts.join('')});out center tags qt;`;
}
