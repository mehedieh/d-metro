import type { DayType, InfoState } from './types.ts';
import type { Direction, Network } from './network.ts';
import { estimateRideMinutes } from './fare.ts';

/** Bangladesh has no DST; Asia/Dhaka is a fixed UTC+06:00. */
export const DHAKA_OFFSET_MIN = 360;

export interface DhakaClock {
  dayOfWeek: number; // 0 = Sunday
  minutes: number; // minutes since local midnight
  isoDate: string; // YYYY-MM-DD local
}

export function dhakaClock(now: Date): DhakaClock {
  const local = new Date(now.getTime() + DHAKA_OFFSET_MIN * 60_000);
  return {
    dayOfWeek: local.getUTCDay(),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
    isoDate: local.toISOString().slice(0, 10),
  };
}

export const parseHm = (hm: string): number => {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
};
export const formatHm = (minutes: number): string => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export function dayTypeFor(net: Network, dayOfWeek: number): { id: string; day: DayType } | null {
  for (const [id, day] of Object.entries(net.dataset.schedule.dayTypes)) {
    if (day.days.includes(dayOfWeek)) return { id, day };
  }
  return null;
}

function headwayAt(day: DayType, minute: number): number {
  for (const band of day.headways) {
    if (minute >= parseHm(band.from) && minute < parseHm(band.to)) return band.minutes;
  }
  return day.headways[day.headways.length - 1]?.minutes ?? 10;
}

/** Departure times (minutes since midnight) from the origin terminus of a direction. */
export function terminusDepartures(day: DayType, direction: Direction): number[] {
  const { first, last } = day[direction];
  const start = parseHm(first);
  const end = parseHm(last);
  const out: number[] = [];
  for (let t = start; t <= end; t += headwayAt(day, t)) out.push(t);
  if (out[out.length - 1] !== end) out.push(end); // the published last train always runs
  return out;
}

export interface Departure {
  minutes: number;
  time: string;
  inMinutes: number;
  direction: Direction;
  isLastTrain: boolean;
  state: InfoState;
}

export type ServiceStatus =
  | { kind: 'running'; dayType: string }
  | { kind: 'not-started'; dayType: string; firstTrain: string }
  | { kind: 'ended'; dayType: string }
  | { kind: 'no-service' };

export function serviceStatus(net: Network, now: Date): ServiceStatus {
  const clock = dhakaClock(now);
  const dt = dayTypeFor(net, clock.dayOfWeek);
  if (!dt) return { kind: 'no-service' };
  const firstStart = Math.min(parseHm(dt.day.southbound.first), parseHm(dt.day.northbound.first));
  const lastEnd = Math.max(
    parseHm(dt.day.southbound.last) + net.line.endToEndMinutes,
    parseHm(dt.day.northbound.last) + net.line.endToEndMinutes,
  );
  if (clock.minutes < firstStart) return { kind: 'not-started', dayType: dt.id, firstTrain: formatHm(firstStart) };
  if (clock.minutes > lastEnd) return { kind: 'ended', dayType: dt.id };
  return { kind: 'running', dayType: dt.id };
}

/**
 * Estimated departures from a station. These are schedule-derived estimates and must always
 * be displayed as "Estimated" — they are not live train positions.
 */
export function nextDepartures(net: Network, stationId: string, direction: Direction, now: Date, limit = 3): Departure[] {
  const clock = dhakaClock(now);
  const dt = dayTypeFor(net, clock.dayOfWeek);
  if (!dt) return [];
  const terminal = direction === 'southbound' ? net.stations[0].id : net.stations[net.stations.length - 1].id;
  const last = net.stations[direction === 'southbound' ? net.stations.length - 1 : 0].id;
  if (stationId === last) return []; // no departures in this direction from the terminating station
  const offset = estimateRideMinutes(net, terminal, stationId);
  const deps = terminusDepartures(dt.day, direction);
  const lastDep = deps[deps.length - 1];
  return deps
    .map((d) => ({ d, at: d + offset }))
    .filter(({ at }) => at >= clock.minutes)
    .slice(0, limit)
    .map(({ d, at }) => ({
      minutes: at,
      time: formatHm(at),
      inMinutes: at - clock.minutes,
      direction,
      isLastTrain: d === lastDep,
      state: 'estimated' as InfoState,
    }));
}

export function lastTrainFrom(net: Network, stationId: string, direction: Direction, now: Date): string | null {
  const dt = dayTypeFor(net, dhakaClock(now).dayOfWeek);
  if (!dt) return null;
  const terminal = direction === 'southbound' ? net.stations[0].id : net.stations[net.stations.length - 1].id;
  return formatHm(parseHm(dt.day[direction].last) + estimateRideMinutes(net, terminal, stationId));
}

/** Estimated minutes between trains right now, or null outside service hours. */
export function currentHeadway(net: Network, now: Date): number | null {
  const clock = dhakaClock(now);
  const dt = dayTypeFor(net, clock.dayOfWeek);
  if (!dt) return null;
  for (const band of dt.day.headways) {
    if (clock.minutes >= parseHm(band.from) && clock.minutes < parseHm(band.to)) return band.minutes;
  }
  return null;
}
