/**
 * FeliCa (JIS X 6319-4) helpers for Dhaka MRT Pass / Rapid Pass.
 *
 * What we know (documented by several independent open-source readers, see docs/NFC.md):
 *  - The transaction history lives in service 0x220F. Its low 6 bits (0b001111) mark a
 *    cyclic, read-only service that does NOT require authentication, so the standard
 *    "Read Without Encryption" command (0x06) returns it. No keys are used or bypassed.
 *  - Each 16-byte block is one transaction, newest first. ~20 blocks are kept.
 *  - The card holds no recharge capability for us: D-Metro never writes to the card.
 *
 * This module is an independent implementation written for D-Metro.
 */

export const SERVICE_CODE_HISTORY = 0x220f;
export const CMD_READ_WITHOUT_ENCRYPTION = 0x06;
export const RES_READ_WITHOUT_ENCRYPTION = 0x07;
export const BLOCK_SIZE = 16;
/** Max blocks per Read Without Encryption request we use (cards accept ≥10 in practice). */
export const BLOCKS_PER_READ = 10;

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  if (clean.length % 2 !== 0) throw new Error('Odd-length hex string');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function bytesToHex(bytes: Uint8Array | number[], sep = ' '): string {
  return Array.from(bytes, (b) => (b & 0xff).toString(16).toUpperCase().padStart(2, '0')).join(sep);
}

/** Builds a Read Without Encryption frame (length byte included) for NfcF.transceive. */
export function buildReadCommand(idm: Uint8Array, startBlock: number, count: number, serviceCode = SERVICE_CODE_HISTORY): Uint8Array {
  if (idm.length !== 8) throw new Error('IDm must be 8 bytes');
  if (count < 1 || count > 15) throw new Error('Block count out of range');
  if (startBlock < 0 || startBlock + count > 255) throw new Error('Block number out of range');
  const len = 1 + 1 + 8 + 1 + 2 + 1 + 2 * count;
  const cmd = new Uint8Array(len);
  let i = 0;
  cmd[i++] = len;
  cmd[i++] = CMD_READ_WITHOUT_ENCRYPTION;
  cmd.set(idm, i);
  i += 8;
  cmd[i++] = 1; // number of services
  cmd[i++] = serviceCode & 0xff; // little-endian service code
  cmd[i++] = (serviceCode >> 8) & 0xff;
  cmd[i++] = count;
  for (let b = 0; b < count; b++) {
    cmd[i++] = 0x80; // 2-byte block list element, access mode 0, service list index 0
    cmd[i++] = startBlock + b;
  }
  return cmd;
}

export interface ReadResponse {
  ok: boolean;
  statusFlag1: number;
  statusFlag2: number;
  blocks: Uint8Array[];
}

export function parseReadResponse(resp: Uint8Array): ReadResponse {
  if (resp.length < 12 || resp[1] !== RES_READ_WITHOUT_ENCRYPTION) {
    return { ok: false, statusFlag1: -1, statusFlag2: -1, blocks: [] };
  }
  const statusFlag1 = resp[10];
  const statusFlag2 = resp[11];
  if (statusFlag1 !== 0 || statusFlag2 !== 0) return { ok: false, statusFlag1, statusFlag2, blocks: [] };
  const n = resp[12] ?? 0;
  const blocks: Uint8Array[] = [];
  for (let b = 0; b < n; b++) {
    const start = 13 + b * BLOCK_SIZE;
    if (start + BLOCK_SIZE > resp.length) break;
    blocks.push(resp.slice(start, start + BLOCK_SIZE));
  }
  return { ok: true, statusFlag1, statusFlag2, blocks };
}

export type TxKind = 'metro-trip' | 'top-up' | 'bus-trip-start' | 'bus-trip-end' | 'unknown';
export type CardKind = 'mrt-pass' | 'rapid-pass' | 'unknown';

const HEADERS: Record<string, { kind: TxKind; card?: CardKind }> = {
  '08 52 10 00': { kind: 'metro-trip' },
  '1D 60 02 01': { kind: 'top-up', card: 'mrt-pass' },
  '42 60 02 00': { kind: 'top-up', card: 'rapid-pass' },
  '08 D2 20 00': { kind: 'bus-trip-start', card: 'rapid-pass' },
  '42 D6 30 00': { kind: 'bus-trip-end', card: 'rapid-pass' },
};

export interface CardTransaction {
  header: string;
  kind: TxKind;
  /** Local (Asia/Dhaka) date-time; the card stores date and hour only. */
  year: number;
  month: number;
  day: number;
  hour: number;
  isoLocal: string;
  fromCode: number;
  toCode: number;
  balanceBdt: number;
  raw: string;
}

/**
 * Timestamp: 24-bit big-endian value at bytes 4..6.
 * bits 17-21 = year offset from the century, 13-16 = month, 8-12 = day, 3-7 = hour.
 */
export function decodeTimestamp(value: number, baseYear: number): { year: number; month: number; day: number; hour: number } {
  return {
    year: baseYear + ((value >> 17) & 0x1f),
    month: (value >> 13) & 0x0f,
    day: (value >> 8) & 0x1f,
    hour: (value >> 3) & 0x1f,
  };
}

export function parseTransactionBlock(block: Uint8Array, baseYear: number): CardTransaction | null {
  if (block.length !== BLOCK_SIZE) return null;
  if (block.every((b) => b === 0)) return null;
  const header = bytesToHex(block.slice(0, 4));
  const ts = (block[4] << 16) | (block[5] << 8) | block[6];
  const t = decodeTimestamp(ts, baseYear);
  if (t.month < 1 || t.month > 12 || t.day < 1 || t.day > 31 || t.hour > 23 || t.year < 2020) return null;
  const balance = block[11] | (block[12] << 8) | (block[13] << 16); // 24-bit little-endian
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    header,
    kind: HEADERS[header]?.kind ?? 'unknown',
    ...t,
    isoLocal: `${t.year}-${pad(t.month)}-${pad(t.day)}T${pad(t.hour)}:00`,
    fromCode: block[8],
    toCode: block[10],
    balanceBdt: balance,
    raw: bytesToHex(block),
  };
}

export interface CardReport {
  idm: string;
  cardKind: CardKind;
  /** Balance after the newest transaction stored on the card. */
  balanceBdt: number | null;
  transactions: (CardTransaction & { amountBdt: number | null })[];
  readAt: string;
}

export function buildCardReport(idmHex: string, blocks: Uint8Array[], readAt: Date, baseYear = readAt.getUTCFullYear() - (readAt.getUTCFullYear() % 100)): CardReport {
  const txs = blocks.map((b) => parseTransactionBlock(b, baseYear)).filter((t): t is CardTransaction => t !== null);
  const withAmounts = txs.map((tx, i) => {
    const older = txs[i + 1];
    return { ...tx, amountBdt: older ? tx.balanceBdt - older.balanceBdt : null };
  });
  let cardKind: CardKind = 'unknown';
  for (const tx of txs) {
    const c = HEADERS[tx.header]?.card;
    if (c) {
      cardKind = c;
      break;
    }
  }
  return {
    idm: idmHex.replace(/\s/g, '').toUpperCase(),
    cardKind,
    balanceBdt: txs.length ? txs[0].balanceBdt : null,
    transactions: withAmounts,
    readAt: readAt.toISOString(),
  };
}

/** Privacy: we store and display only a masked card identifier. */
export function maskIdm(idm: string): string {
  const clean = idm.replace(/\s/g, '').toUpperCase();
  return clean.length <= 4 ? clean : `•••• ${clean.slice(-4)}`;
}
