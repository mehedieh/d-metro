// CI gate: the bundled dataset must validate and every station pair must be quotable.
import { readFileSync } from 'node:fs';
import type { MetroDataset } from '../src/core/types.ts';
import { createNetwork, validateDataset } from '../src/core/network.ts';
import { quoteFare } from '../src/core/fare.ts';

const ds = JSON.parse(readFileSync(new URL('../data/metro.json', import.meta.url), 'utf8')) as MetroDataset;
const errors = validateDataset(ds);
const net = createNetwork(ds);
let pairs = 0;
for (const a of net.stations) for (const b of net.stations) if (a.id !== b.id) {
  quoteFare(net, a.id, b.id);
  pairs++;
}
const unverified = Object.entries(ds.sources).filter(([, s]) => s.reliability === 'unverified').map(([id]) => id);
const staleDays = (d: string) => (Date.now() - Date.parse(d)) / 86_400_000;
const stale = Object.entries(ds.sources).filter(([, s]) => staleDays(s.lastVerified) > 180).map(([id]) => id);

console.log(`dataset ${ds.dataVersion}: ${net.stations.length} operational stations, ${net.plannedStations.length} planned, ${pairs} fare pairs`);
if (unverified.length) console.log(`::warning::Unverified sources still referenced: ${unverified.join(', ')}`);
if (stale.length) console.log(`::warning::Sources not re-verified in 180 days: ${stale.join(', ')}`);
if (errors.length) {
  console.error(errors.map((e) => `::error::${e}`).join('\n'));
  process.exit(1);
}
