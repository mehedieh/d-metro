import type { Concession, FareProduct, MetroDataset } from './types.ts';
import type { Network } from './network.ts';

export interface FareQuote {
  fromId: string;
  toId: string;
  stops: number;
  distanceKm: number;
  estimatedMinutes: number;
  baseFareBdt: number;
  products: {
    product: FareProduct;
    fareBdt: number;
    savingBdt: number;
  }[];
  concessions: {
    concession: Concession;
    fareBdt: number;
    /** False when the operator's rounding for fractional fares is not confirmed. */
    exact: boolean;
  }[];
  fareTableVersion: string;
  verification: string;
}

export class FareError extends Error {}

/** Single source of truth for metro fares. All screens call this; no fare is hard-coded elsewhere. */
export function baseFare(ds: MetroDataset, fromId: string, toId: string): number {
  const order = ds.fares.stationOrder;
  const i = order.indexOf(fromId);
  const j = order.indexOf(toId);
  if (i < 0 || j < 0) throw new FareError(`No fare defined for ${fromId} → ${toId}`);
  return ds.fares.matrixBdt[i][j];
}

/** Applies a percentage discount. Card fares are whole taka in every published example. */
export function applyDiscount(fare: number, percent: number): number {
  return Math.round(fare * (100 - percent)) / 100;
}

export function estimateRideMinutes(net: Network, fromId: string, toId: string): number {
  const total = net.chainageKm[net.chainageKm.length - 1];
  const km = net.distanceKm(fromId, toId);
  if (km === 0) return 0;
  // Proportional to distance, with a floor of ~2 minutes per hop (dwell + acceleration).
  const proportional = (km / total) * net.line.endToEndMinutes;
  return Math.max(Math.round(proportional), net.stopsBetween(fromId, toId) * 2);
}

export function quoteFare(net: Network, fromId: string, toId: string): FareQuote {
  const ds = net.dataset;
  if (fromId === toId) throw new FareError('Origin and destination are the same station');
  // indexOf throws for planned / non-operational stations, so they can never be quoted.
  net.indexOf(fromId);
  net.indexOf(toId);
  const base = baseFare(ds, fromId, toId);
  return {
    fromId,
    toId,
    stops: net.stopsBetween(fromId, toId),
    distanceKm: net.distanceKm(fromId, toId),
    estimatedMinutes: estimateRideMinutes(net, fromId, toId),
    baseFareBdt: base,
    products: ds.fares.products.map((product) => {
      const fareBdt = applyDiscount(base, product.discountPercent);
      return { product, fareBdt, savingBdt: Math.round((base - fareBdt) * 100) / 100 };
    }),
    concessions: ds.fares.concessions
      .filter((c) => c.active)
      .map((concession) => {
        const fareBdt = applyDiscount(base, concession.discountPercent);
        return { concession, fareBdt, exact: concession.roundingConfirmed || Number.isInteger(fareBdt) };
      }),
    fareTableVersion: ds.fares.version,
    verification: ds.fares.verification,
  };
}

/** Theoretical fare from the published basis; used only to sanity-check the matrix. */
export function fareFromBasis(ds: MetroDataset, km: number): number {
  const { perKmBdt, minimumBdt, maximumBdt } = ds.fares.basis;
  const raw = Math.ceil((km * perKmBdt) / 10) * 10;
  return Math.min(maximumBdt, Math.max(minimumBdt, raw));
}
