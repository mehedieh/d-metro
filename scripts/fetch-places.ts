// Fetches OpenStreetMap places around every operational station and writes data/places.json,
// which is bundled into the APK so Explore works offline and when Overpass servers are busy.
// Run in CI before each build (failures keep the previous file). Usage: npm run fetch:places
import { readFileSync, writeFileSync } from 'node:fs';
import type { MetroDataset } from '../src/core/types.ts';
import { createNetwork } from '../src/core/network.ts';
import { buildOverpassQuery, parseOverpass, toSnapshotPlace, type PlacesSnapshot } from '../src/core/places.ts';

const RADIUS_M = 1500;
const MAX_PER_STATION = 150;
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

const root = new URL('..', import.meta.url);
const ds = JSON.parse(readFileSync(new URL('data/metro.json', root), 'utf8')) as MetroDataset;
const net = createNetwork(ds);
const outPath = new URL('data/places.json', root);
const previous = JSON.parse(readFileSync(outPath, 'utf8')) as PlacesSnapshot;

async function query(body: string): Promise<{ elements: never[] }> {
  let last: unknown;
  for (const endpoint of ENDPOINTS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          body,
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'D-Metro-CI/1.0 (+https://github.com/mehedieh)' },
          signal: AbortSignal.timeout(60_000),
        });
        if (!res.ok) throw new Error(`${endpoint} HTTP ${res.status}`);
        return (await res.json()) as { elements: never[] };
      } catch (e) {
        last = e;
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
  }
  throw last;
}

const out: PlacesSnapshot = { generatedAt: new Date().toISOString(), radiusM: RADIUS_M, stations: { ...previous.stations } };
let ok = 0;
for (const s of net.stations) {
  try {
    const json = await query(`data=${encodeURIComponent(buildOverpassQuery(s, RADIUS_M))}`);
    const places = parseOverpass(json, s).slice(0, MAX_PER_STATION).map(toSnapshotPlace);
    if (places.length) {
      out.stations[s.id] = places;
      ok++;
    }
    console.log(`${s.code} ${s.name.en}: ${places.length} places`);
  } catch (e) {
    console.log(`::warning::${s.name.en}: ${e instanceof Error ? e.message : e} — keeping previous data`);
  }
  await new Promise((r) => setTimeout(r, 1500)); // be polite to the shared Overpass servers
}

if (ok === 0) {
  console.log('::warning::No station could be fetched; data/places.json left unchanged.');
  process.exit(0);
}
writeFileSync(outPath, JSON.stringify(out));
console.log(`data/places.json updated for ${ok}/${net.stations.length} stations.`);
