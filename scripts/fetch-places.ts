// Builds data/places.json: every categorised, named OpenStreetMap place along the MRT-6 corridor
// (≈3 km either side of the line). It is bundled in the APK so Explore shows results instantly
// and offline. Run by CI before each build and weekly by refresh-places.yml. Failures keep the
// previous file. Usage: npm run fetch:places
import { readFileSync, writeFileSync } from 'node:fs';
import type { MetroDataset } from '../src/core/types.ts';
import { createNetwork } from '../src/core/network.ts';
import { buildOverpassBboxQuery, parseOverpass, toCorridorRow, PLACE_CATEGORIES, type CorridorPlaces, type CorridorRow } from '../src/core/places.ts';

const MARGIN_DEG_LAT = 0.03; // ≈3.3 km
const MARGIN_DEG_LON = 0.035; // ≈3.6 km at Dhaka's latitude
const TILE = 0.05;
/** Never hold up an APK build for long: stop after this and keep the previous file if incomplete. */
const DEADLINE = Date.now() + 9 * 60_000;
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const root = new URL('..', import.meta.url);
const ds = JSON.parse(readFileSync(new URL('data/metro.json', root), 'utf8')) as MetroDataset;
const net = createNetwork(ds);
const outPath = new URL('data/places.json', root);

const lats = net.stations.map((s) => s.lat);
const lons = net.stations.map((s) => s.lon);
const bbox: [number, number, number, number] = [
  Math.min(...lons) - MARGIN_DEG_LON,
  Math.min(...lats) - MARGIN_DEG_LAT,
  Math.max(...lons) + MARGIN_DEG_LON,
  Math.max(...lats) + MARGIN_DEG_LAT,
].map((v) => Math.round(v * 1e4) / 1e4) as [number, number, number, number];

type Json = { elements?: never[]; remark?: string };
async function query(tile: [number, number, number, number]): Promise<Json> {
  let last: unknown;
  for (let attempt = 0; attempt < 2 && Date.now() < DEADLINE; attempt++) {
    for (const endpoint of ENDPOINTS) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          body: `data=${encodeURIComponent(buildOverpassBboxQuery(tile))}`,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'D-Metro-CI/1.0 (+https://github.com/mehedieh)' },
          signal: AbortSignal.timeout(60_000),
        });
        if (!res.ok) throw new Error(`${endpoint} HTTP ${res.status}`);
        const json = (await res.json()) as Json;
        // Overpass reports timeouts/out-of-memory in "remark" with a partial result — treat as failure.
        if (json.remark && /error|timed out|out of memory/i.test(json.remark)) throw new Error(`${endpoint}: ${json.remark}`);
        return json;
      } catch (e) {
        last = e;
        await new Promise((r) => setTimeout(r, 4000));
      }
    }
  }
  throw last ?? new Error('time limit reached');
}

const tiles: [number, number, number, number][] = [];
for (let w = bbox[0]; w < bbox[2]; w += TILE) {
  for (let s = bbox[1]; s < bbox[3]; s += TILE) {
    tiles.push([w, s, Math.min(w + TILE, bbox[2]), Math.min(s + TILE, bbox[3])].map((v) => Math.round(v * 1e4) / 1e4) as [number, number, number, number]);
  }
}

const rows = new Map<string, CorridorRow>();
let failed = 0;
for (const [i, tile] of tiles.entries()) {
  if (Date.now() > DEADLINE) {
    failed++;
    console.log(`::warning::tile ${i + 1}/${tiles.length} skipped: time limit reached`);
    continue;
  }
  try {
    const center = { lat: (tile[1] + tile[3]) / 2, lon: (tile[0] + tile[2]) / 2 };
    const places = parseOverpass(await query(tile), center);
    for (const p of places) rows.set(p.id, toCorridorRow(p, PLACE_CATEGORIES));
    console.log(`tile ${i + 1}/${tiles.length}: ${places.length} places`);
  } catch (e) {
    failed++;
    console.log(`::warning::tile ${i + 1}/${tiles.length} failed: ${e instanceof Error ? e.message : e}`);
  }
  await new Promise((r) => setTimeout(r, 1500)); // be polite to the shared servers
}

if (failed > tiles.length / 4 || rows.size < 500) {
  console.log(`::warning::Too many failures (${failed}/${tiles.length} tiles, ${rows.size} places); data/places.json left unchanged.`);
  process.exit(0);
}
const out: CorridorPlaces = { generatedAt: new Date().toISOString(), bbox, categories: PLACE_CATEGORIES, items: [...rows.values()].sort((a, b) => a[0].localeCompare(b[0])) };
writeFileSync(outPath, JSON.stringify(out));
console.log(`data/places.json: ${rows.size} places in ${tiles.length} tiles (${failed} failed), bbox ${bbox.join(',')}`);
