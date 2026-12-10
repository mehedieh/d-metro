// Runtime configuration. EXPO_PUBLIC_* values are inlined at build time by Expo and are
// public by design (the Supabase anon key is protected by Row Level Security, not secrecy).

export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  /** Identifies D-Metro to OpenStreetMap community services, as their usage policies require. */
  userAgent: 'D-Metro/1.0 (+https://github.com/mehedieh)',
  overpassEndpoints: ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'],
  photonEndpoint: 'https://photon.komoot.io/api/',
  osrmFootEndpoint: 'https://routing.openstreetmap.de/routed-foot/route/v1/foot/',
  /** OpenFreeMap vector tiles: free, no API key, OSM-based. Swap here to change provider. */
  mapStyle: 'https://tiles.openfreemap.org/styles/positron',
  mapLibreJs: 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js',
  mapLibreCss: 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css',
  /** Dhaka bounding box: west, south, east, north. */
  dhakaBbox: [90.25, 23.65, 90.55, 23.95] as const,
};

export const hasBackend = (): boolean => !!config.supabaseUrl && !!config.supabaseAnonKey;

export async function fetchJson<T>(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 12000);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': config.userAgent, ...(init.headers ?? {}) },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
