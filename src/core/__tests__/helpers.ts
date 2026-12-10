import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { MetroDataset } from '../types.ts';
import { createNetwork } from '../network.ts';

export function loadDataset(): MetroDataset {
  const path = fileURLToPath(new URL('../../../data/metro.json', import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8')) as MetroDataset;
}

export const ds = loadDataset();
export const net = createNetwork(ds);

/** Builds a 16-byte block with the documented layout. */
export function makeBlock(opts: { header: number[]; year: number; month: number; day: number; hour: number; from: number; to: number; balance: number }): Uint8Array {
  const b = new Uint8Array(16);
  b.set(opts.header, 0);
  const ts = ((opts.year % 100) << 17) | (opts.month << 13) | (opts.day << 8) | (opts.hour << 3);
  b[4] = (ts >> 16) & 0xff;
  b[5] = (ts >> 8) & 0xff;
  b[6] = ts & 0xff;
  b[8] = opts.from;
  b[10] = opts.to;
  b[11] = opts.balance & 0xff;
  b[12] = (opts.balance >> 8) & 0xff;
  b[13] = (opts.balance >> 16) & 0xff;
  return b;
}
