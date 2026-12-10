import { config, fetchJson } from './config';
import { buildOverpassQuery, corridorPlacesNear, estimateWalk, inCorridor, parseOverpass, type CorridorPlaces, type LatLon, type Place, type PlaceCategory } from '@/core';
import bundledPlacesJson from '../../data/places.json';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Provider abstraction: each capability has an interface and one or more implementations,
// so D-Metro is never locked to a single mapping vendor.

export interface GeocodeResult extends LatLon {
  id: string;
  label: string;
  detail: string;
}

export interface Geocoder {
  search(query: string, near?: LatLon): Promise<GeocodeResult[]>;
}

export interface WalkRouter {
  /** Returns routed walking distance/duration or null if the provider is unreachable. */
  walk(from: LatLon, to: LatLon): Promise<{ meters: number; minutes: number; geometry: LatLon[] } | null>;
}

export interface PlacesProvider {
  around(center: LatLon, radiusM: number, categories?: PlaceCategory[]): Promise<Place[]>;
}

// ---------- Photon (OpenStreetMap-based geocoder that permits type-ahead) ----------
interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: { osm_id: number; osm_type: string; name?: string; street?: string; district?: string; city?: string; locality?: string; type?: string };
}

export const photonGeocoder: Geocoder = {
  async search(query, near) {
    const q = query.trim();
    if (q.length < 3) return [];
    const [w, s, e, n] = config.dhakaBbox;
    const params = new URLSearchParams({ q, limit: '10', bbox: `${w},${s},${e},${n}` });
    if (near) {
      params.set('lat', String(near.lat));
      params.set('lon', String(near.lon));
    }
    const json = await fetchJson<{ features: PhotonFeature[] }>(`${config.photonEndpoint}?${params}`, { timeoutMs: 8000 });
    return json.features
      .filter((f) => f.properties.name)
      .map((f) => ({
        id: `${f.properties.osm_type}${f.properties.osm_id}`,
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
        label: f.properties.name as string,
        detail: [f.properties.street, f.properties.locality ?? f.properties.district, f.properties.city].filter(Boolean).join(', '),
      }));
  },
};

// ---------- OSRM foot routing (FOSSGIS community server) with honest fallback ----------
export const osrmWalkRouter: WalkRouter = {
  async walk(from, to) {
    try {
      const url = `${config.osrmFootEndpoint}${from.lon},${from.lat};${to.lon},${to.lat}?overview=simplified&geometries=geojson`;
      const json = await fetchJson<{ code: string; routes: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[] }>(url, {
        timeoutMs: 8000,
      });
      const r = json.routes?.[0];
      if (json.code !== 'Ok' || !r) return null;
      return {
        meters: Math.round(r.distance),
        // OSRM foot speed is optimistic for Dhaka footpaths; use our conservative pace.
        minutes: estimateWalkMinutes(r.distance),
        geometry: r.geometry.coordinates.map(([lon, lat]) => ({ lat, lon })),
      };
    } catch {
      return null;
    }
  },
};
const estimateWalkMinutes = (m: number) => Math.max(1, Math.round(m / 75));

/** Straight-line estimate, always labelled as such in the UI. */
export function fallbackWalk(from: LatLon, to: LatLon) {
  return estimateWalk(from, to);
}

// ---------- Places: instant from the bundled corridor list, refreshed live from Overpass ----------
const corridor = bundledPlacesJson as unknown as CorridorPlaces;
const LIVE_TTL_MS = 3 * 24 * 3600 * 1000;

/** Instant results (no network): the OSM places shipped inside the APK. */
export function instantPlaces(center: LatLon, radiusM: number): { places: Place[]; generatedAt: string | null; covered: boolean } {
  const covered = inCorridor(corridor, center, Math.min(radiusM, 3000));
  return { places: corridorPlacesNear(corridor, center, radiusM), generatedAt: corridor.generatedAt, covered: corridor.items.length > 0 && covered };
}

/** Resolves with the first mirror that answers; rejects only if every mirror fails. */
function firstSuccessful<T>(tasks: Promise<T>[]): Promise<T> {
  return new Promise((resolve, reject) => {
    let failures = 0;
    let lastError: unknown = null;
    tasks.forEach((t) =>
      t.then(resolve, (e) => {
        lastError = e;
        failures += 1;
        if (failures === tasks.length) reject(lastError);
      }),
    );
  });
}

/** Live results from OpenStreetMap, cached on the device for a few days. */
export async function livePlaces(center: LatLon, radiusM: number): Promise<{ places: Place[]; fetchedAt: string }> {
  const key = `dmetro-live-places:${center.lat.toFixed(3)},${center.lon.toFixed(3)}:${radiusM}`;
  const cachedRaw = await AsyncStorage.getItem(key).catch(() => null);
  if (cachedRaw) {
    const cached = JSON.parse(cachedRaw) as { at: number; places: Place[] };
    if (Date.now() - cached.at < LIVE_TTL_MS) return { places: cached.places, fetchedAt: new Date(cached.at).toISOString() };
  }
  const body = `data=${encodeURIComponent(buildOverpassQuery(center, radiusM))}`;
  const json = await firstSuccessful(
    config.overpassEndpoints.map((endpoint) =>
      fetchJson<{ elements: never[] }>(endpoint, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeoutMs: 25000 }),
    ),
  );
  const places = parseOverpass(json, center);
  await AsyncStorage.setItem(key, JSON.stringify({ at: Date.now(), places })).catch(() => undefined);
  return { places, fetchedAt: new Date().toISOString() };
}

/** Kept for the PlacesProvider interface. */
export const overpassPlaces: PlacesProvider = {
  async around(center, radiusM) {
    const instant = instantPlaces(center, radiusM);
    if (instant.places.length) return instant.places;
    return (await livePlaces(center, radiusM)).places;
  },
};

export const providers = { geocoder: photonGeocoder, walk: osrmWalkRouter, places: overpassPlaces };
