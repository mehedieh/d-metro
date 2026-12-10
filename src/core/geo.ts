import type { LatLon } from './types.ts';

const EARTH_RADIUS_M = 6_371_008.8;
const toRad = (deg: number): number => (deg * Math.PI) / 180;
const toDeg = (rad: number): number => (rad * 180) / Math.PI;

/** Great-circle distance in metres. */
export function haversineM(a: LatLon, b: LatLon): number {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Initial bearing in degrees (0 = north, clockwise). */
export function bearingDeg(a: LatLon, b: LatLon): number {
  const y = Math.sin(toRad(b.lon - a.lon)) * Math.cos(toRad(b.lat));
  const x =
    Math.cos(toRad(a.lat)) * Math.sin(toRad(b.lat)) -
    Math.sin(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.cos(toRad(b.lon - a.lon));
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const COMPASS_EN = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export function compassPoint(bearing: number): string {
  return COMPASS_EN[Math.round(((bearing % 360) + 360) % 360 / 45) % 8];
}

/**
 * Dhaka streets are not straight lines. When no routing engine is reachable we inflate
 * the straight-line distance by a detour factor. Results must be labelled "estimated".
 */
export const DETOUR_FACTOR = 1.35;
export const WALK_SPEED_M_PER_MIN = 75; // ~4.5 km/h, conservative for crowded footpaths

export function estimateWalk(a: LatLon, b: LatLon): { meters: number; minutes: number } {
  const meters = Math.round(haversineM(a, b) * DETOUR_FACTOR);
  return { meters, minutes: Math.max(1, Math.round(meters / WALK_SPEED_M_PER_MIN)) };
}

export function isInsideDhakaBounds(p: LatLon): boolean {
  // Generous Greater Dhaka bounding box; used to reject obviously wrong GPS fixes.
  return p.lat > 23.55 && p.lat < 24.05 && p.lon > 90.2 && p.lon < 90.6;
}

/** Projects point p onto segment a→b. Returns fraction t in [0,1] and distance to the segment. */
export function projectOnSegment(p: LatLon, a: LatLon, b: LatLon): { t: number; distanceM: number } {
  // Local equirectangular projection is accurate enough at city scale.
  const k = Math.cos(toRad((a.lat + b.lat) / 2));
  const ax = a.lon * k, ay = a.lat, bx = b.lon * k, by = b.lat, px = p.lon * k, py = p.lat;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  const proj = { lat: ay + t * dy, lon: (ax + t * dx) / k };
  return { t, distanceM: haversineM(p, proj) };
}

export function formatDistance(meters: number): string {
  return meters < 1000 ? `${Math.round(meters / 10) * 10} m` : `${(meters / 1000).toFixed(1)} km`;
}
