import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ds, makeBlock, net } from './helpers.ts';
import { validateDataset, createNetwork } from '../network.ts';
import { quoteFare, baseFare, applyDiscount, FareError } from '../fare.ts';
import { dhakaClock, nextDepartures, serviceStatus, terminusDepartures, lastTrainFrom } from '../schedule.ts';
import { buildReadCommand, parseReadResponse, buildCardReport, hexToBytes, bytesToHex, maskIdm, decodeTimestamp } from '../felica.ts';
import { planJourney } from '../journey.ts';
import { trackPosition } from '../tracking.ts';
import { buildOverpassQuery, parseOverpass, filterPlaces } from '../places.ts';
import { computeStats } from '../stats.ts';
import { taka, toBnDigits, timeLabel } from '../format.ts';
import { haversineM } from '../geo.ts';

// ---------- Dataset ----------
test('dataset passes structural validation', () => {
  assert.deepEqual(validateDataset(ds), []);
});

test('exactly the 16 operational MRT-6 stations, in order', () => {
  assert.equal(net.stations.length, 16);
  assert.equal(net.stations[0].id, 'uttara-north');
  assert.equal(net.stations[15].id, 'motijheel');
  net.stations.forEach((s, i) => assert.equal(s.seq, i + 1));
  assert.ok(net.stations.every((s) => s.status === 'operational'));
});

test('Kamalapur is planned, never operational, never routable', () => {
  assert.equal(net.plannedStations.length, 1);
  assert.equal(net.plannedStations[0].id, 'kamalapur');
  assert.throws(() => net.indexOf('kamalapur'));
  assert.throws(() => quoteFare(net, 'motijheel', 'kamalapur'));
});

test('a dataset that lists a non-operational station on the route is rejected', () => {
  const bad = structuredClone(ds);
  bad.lines[0].stationIds.push('kamalapur');
  assert.throws(() => createNetwork(bad));
});

test('chainage sums to the official 20.1 km and increases monotonically', () => {
  assert.equal(net.chainageKm[0], 0);
  assert.ok(Math.abs(net.chainageKm[15] - 20.1) < 0.02);
  for (let i = 1; i < 16; i++) assert.ok(net.chainageKm[i] > net.chainageKm[i - 1]);
});

test('every card station code maps to a known station or a labelled bus stop', () => {
  for (const [code, id] of Object.entries(ds.cardStationCodes)) {
    if (id.startsWith('hj:')) continue;
    assert.ok(net.byId.get(id), `card code ${code}`);
    assert.equal(net.byId.get(id)!.cardCode, Number(code));
  }
});

// ---------- Fares ----------
test('all 240 ordered station pairs produce a valid quote', () => {
  let n = 0;
  for (const a of net.stations) {
    for (const b of net.stations) {
      if (a.id === b.id) continue;
      const q = quoteFare(net, a.id, b.id);
      assert.ok(q.baseFareBdt >= 20 && q.baseFareBdt <= 100);
      assert.equal(q.baseFareBdt % 10, 0);
      assert.equal(q.baseFareBdt, baseFare(ds, b.id, a.id), 'symmetric');
      assert.equal(q.stops, Math.abs(a.seq - b.seq));
      assert.ok(q.estimatedMinutes > 0 && q.estimatedMinutes <= 40);
      n++;
    }
  }
  assert.equal(n, 240);
});

test('fares never decrease as you travel further from an origin', () => {
  for (let i = 0; i < 16; i++) {
    for (let j = i + 2; j < 16; j++) {
      assert.ok(ds.fares.matrixBdt[i][j] >= ds.fares.matrixBdt[i][j - 1], `row ${i} col ${j}`);
    }
  }
});

test('published reference fares', () => {
  assert.equal(baseFare(ds, 'uttara-north', 'motijheel'), 100);
  assert.equal(baseFare(ds, 'uttara-north', 'agargaon'), 60);
  assert.equal(baseFare(ds, 'farmgate', 'motijheel'), 30);
  assert.equal(baseFare(ds, 'shahbag', 'motijheel'), 20);
  const q = quoteFare(net, 'uttara-north', 'motijheel');
  const mrt = q.products.find((p) => p.product.id === 'mrt-pass')!;
  assert.equal(mrt.fareBdt, 90);
  assert.equal(mrt.savingBdt, 10);
  const senior = q.concessions.find((c) => c.concession.id === 'senior-65')!;
  assert.equal(senior.fareBdt, 75);
  assert.equal(senior.exact, true);
  // inactive (unconfirmed) concessions are not quoted
  assert.equal(q.concessions.find((c) => c.concession.id === 'student'), undefined);
});

test('fractional concession fares are flagged as inexact', () => {
  const q = quoteFare(net, 'uttara-north', 'pallabi'); // 30
  const senior = q.concessions.find((c) => c.concession.id === 'senior-65')!;
  assert.equal(senior.fareBdt, 22.5);
  assert.equal(senior.exact, false);
});

test('same-station and unknown-station quotes throw', () => {
  assert.throws(() => quoteFare(net, 'farmgate', 'farmgate'), FareError);
  assert.throws(() => baseFare(ds, 'nowhere', 'farmgate'), FareError);
  assert.equal(applyDiscount(70, 10), 63);
});

// ---------- Schedule ----------
const dhaka = (iso: string) => new Date(`${iso}+06:00`);

test('Dhaka clock uses fixed UTC+6', () => {
  const c = dhakaClock(new Date('2026-12-10T02:00:00Z'));
  assert.equal(c.minutes, 8 * 60);
  assert.equal(c.dayOfWeek, 4); // Thursday
  assert.equal(c.isoDate, '2026-12-10');
});

test('terminus departures start at first train and end exactly at last train', () => {
  const day = ds.schedule.dayTypes.regular;
  const deps = terminusDepartures(day, 'southbound');
  assert.equal(deps[0], 6 * 60 + 30);
  assert.equal(deps[deps.length - 1], 21 * 60 + 50);
  for (let i = 1; i < deps.length; i++) assert.ok(deps[i] - deps[i - 1] <= 10 && deps[i] > deps[i - 1]);
});

test('service status across a regular day and a Friday', () => {
  assert.equal(serviceStatus(net, dhaka('2026-12-10T05:00:00')).kind, 'not-started');
  assert.equal(serviceStatus(net, dhaka('2026-12-10T12:00:00')).kind, 'running');
  assert.equal(serviceStatus(net, dhaka('2026-12-10T23:45:00')).kind, 'ended');
  const fri = serviceStatus(net, dhaka('2026-12-11T10:00:00'));
  assert.equal(fri.kind, 'not-started');
  assert.equal(fri.kind === 'not-started' && fri.firstTrain, '15:00');
});

test('next departures are estimates, in the future, and terminate correctly', () => {
  const now = dhaka('2026-12-10T09:00:00');
  const deps = nextDepartures(net, 'farmgate', 'southbound', now, 3);
  assert.equal(deps.length, 3);
  assert.ok(deps.every((d) => d.state === 'estimated' && d.inMinutes >= 0));
  assert.deepEqual(nextDepartures(net, 'motijheel', 'southbound', now), []);
  assert.equal(nextDepartures(net, 'uttara-north', 'northbound', now).length, 0);
  const late = nextDepartures(net, 'uttara-north', 'southbound', dhaka('2026-12-10T21:45:00'), 5);
  assert.equal(late.at(-1)!.isLastTrain, true);
  assert.equal(lastTrainFrom(net, 'uttara-north', 'southbound', now), '21:50');
});

// ---------- FeliCa ----------
const IDM = hexToBytes('01 2E 4C D3 9A 11 22 33');

test('Read Without Encryption command layout', () => {
  const cmd = buildReadCommand(IDM, 0, 10);
  assert.equal(cmd.length, 34);
  assert.equal(cmd[0], 34);
  assert.equal(cmd[1], 0x06);
  assert.equal(bytesToHex(cmd.slice(2, 10)), '01 2E 4C D3 9A 11 22 33');
  assert.equal(cmd[10], 1);
  assert.equal(cmd[11], 0x0f); // service code little-endian
  assert.equal(cmd[12], 0x22);
  assert.equal(cmd[13], 10);
  assert.deepEqual([...cmd.slice(14, 18)], [0x80, 0, 0x80, 1]);
  assert.equal(buildReadCommand(IDM, 10, 10)[15], 10);
  assert.throws(() => buildReadCommand(IDM.slice(0, 4), 0, 1));
});

test('response parsing honours status flags', () => {
  const ok = new Uint8Array(13 + 32);
  ok[1] = 0x07;
  ok[12] = 2;
  ok[13] = 0xaa;
  const r = parseReadResponse(ok);
  assert.equal(r.ok, true);
  assert.equal(r.blocks.length, 2);
  assert.equal(r.blocks[0][0], 0xaa);
  const err = new Uint8Array(13);
  err[1] = 0x07;
  err[10] = 0x01;
  err[11] = 0xa6;
  assert.equal(parseReadResponse(err).ok, false);
  assert.equal(parseReadResponse(new Uint8Array([3, 0x09, 0])).ok, false);
});

test('timestamp decoding', () => {
  const v = (26 << 17) | (12 << 13) | (10 << 8) | (9 << 3);
  assert.deepEqual(decodeTimestamp(v, 2000), { year: 2026, month: 12, day: 10, hour: 9 });
});

test('card report: balance, amounts, trip stations, card kind', () => {
  const blocks = [
    makeBlock({ header: [0x08, 0x52, 0x10, 0x00], year: 2026, month: 12, day: 10, hour: 9, from: 90, to: 40, balance: 377 }),
    makeBlock({ header: [0x1d, 0x60, 0x02, 0x01], year: 2026, month: 12, day: 9, hour: 18, from: 40, to: 40, balance: 440 }),
    makeBlock({ header: [0x08, 0x52, 0x10, 0x00], year: 2026, month: 12, day: 9, hour: 8, from: 40, to: 90, balance: 240 }),
    new Uint8Array(16), // empty slot
  ];
  const r = buildCardReport('012E4CD39A112233', blocks, new Date('2026-12-10T05:00:00Z'));
  assert.equal(r.balanceBdt, 377);
  assert.equal(r.cardKind, 'mrt-pass');
  assert.equal(r.transactions.length, 3);
  assert.equal(r.transactions[0].amountBdt, -63); // Uttara North → Farmgate with card = 70 × 0.9
  assert.equal(r.transactions[1].amountBdt, 200); // top-up
  assert.equal(r.transactions[2].amountBdt, null);
  assert.equal(net.stationByCardCode(r.transactions[0].fromCode)!.id, 'uttara-north');
  assert.equal(net.stationByCardCode(r.transactions[0].toCode)!.id, 'farmgate');
  assert.equal(r.transactions[0].isoLocal, '2026-12-10T09:00');
  assert.equal(maskIdm(r.idm), '•••• 2233');
});

// ---------- Journey planning ----------
const BASHUNDHARA_CITY = { lat: 23.7509, lon: 90.3906 }; // Panthapath
const UTTARA_SECTOR_7 = { lat: 23.8713, lon: 90.3984 };

test('journey to Bashundhara City alights at Karwan Bazar', () => {
  const res = planJourney(net, { origin: net.byId.get('mirpur-10')!, destination: BASHUNDHARA_CITY });
  assert.ok(res.best);
  assert.equal(res.best!.boarding.id, 'mirpur-10');
  assert.equal(res.best!.alighting.id, 'karwan-bazar');
  assert.equal(res.best!.direction, 'southbound');
  assert.equal(res.best!.fare.baseFareBdt, 40);
  assert.ok(res.best!.egress.state === 'estimated');
  assert.equal(res.best!.egress.price, null, 'never invents last-mile prices');
  assert.ok(res.best!.totalMinutes > res.best!.rideMinutes);
});

test('origin far from the line gets a motorised access leg', () => {
  const res = planJourney(net, { origin: UTTARA_SECTOR_7, destination: net.byId.get('shahbag')! });
  assert.ok(res.best);
  assert.notEqual(res.best!.access.mode, 'walk');
  assert.equal(res.best!.costComplete, false);
});

test('two points near the same station: metro not useful', () => {
  const a = { lat: 23.7605, lon: 90.3870 };
  const b = { lat: 23.7590, lon: 90.3850 };
  const res = planJourney(net, { origin: a, destination: b });
  assert.equal(res.best, null);
  assert.equal(res.metroNotUseful?.reason, 'same-station');
});

// ---------- Tracking ----------
test('passenger tracking follows the phone along the route', () => {
  const start = trackPosition(net, 'agargaon', 'karwan-bazar', net.byId.get('agargaon')!);
  assert.equal(start.stopsRemaining, 3);
  assert.equal(start.onRoute, true);
  const mid = trackPosition(net, 'agargaon', 'karwan-bazar', net.byId.get('farmgate')!);
  assert.equal(mid.stopsRemaining, 1);
  assert.equal(mid.approaching, false);
  const end = trackPosition(net, 'agargaon', 'karwan-bazar', net.byId.get('karwan-bazar')!);
  assert.equal(end.arrived, true);
  const off = trackPosition(net, 'agargaon', 'karwan-bazar', { lat: 23.8, lon: 90.45 });
  assert.equal(off.onRoute, false);
});

// ---------- Places ----------
test('overpass query and parsing', () => {
  const center = net.byId.get('shahbag')!;
  const q = buildOverpassQuery(center, 800, ['healthcare', 'tourism']);
  assert.match(q, /around:800,23\.738500,90\.395800/);
  assert.match(q, /hospital/);
  assert.doesNotMatch(q, /restaurant/);
  const places = parseOverpass(
    {
      elements: [
        { type: 'node', id: 1, lat: 23.7372, lon: 90.3947, tags: { name: 'Bangladesh National Museum', tourism: 'museum', 'name:bn': 'বাংলাদেশ জাতীয় জাদুঘর' } },
        { type: 'way', id: 2, center: { lat: 23.739, lon: 90.396 }, tags: { name: 'Some Hospital', amenity: 'hospital' } },
        { type: 'node', id: 3, lat: 23.739, lon: 90.396, tags: { amenity: 'atm' } }, // unnamed → dropped
        { type: 'node', id: 4, lat: 23.739, lon: 90.396, tags: { name: 'Bench', leisure: 'picnic_table' } }, // uncategorised
      ],
    },
    center,
  );
  assert.equal(places.length, 2);
  assert.ok(places[0].meters <= places[1].meters);
  assert.equal(filterPlaces(places, { categories: ['tourism'] }).length, 1);
  assert.equal(filterPlaces(places, { query: 'museum' })[0].nameBn, 'বাংলাদেশ জাতীয় জাদুঘর');
});

// ---------- Stats & format ----------
test('commute statistics', () => {
  const s = computeStats(
    net,
    [
      { id: '1', fromId: 'uttara-north', toId: 'farmgate', at: '2026-12-01T08:00', paidBdt: 63, product: 'mrt-pass', minutes: 30 },
      { id: '2', fromId: 'farmgate', toId: 'uttara-north', at: '2026-12-01T18:00', paidBdt: 63, product: 'mrt-pass', minutes: 32 },
      { id: '3', fromId: 'farmgate', toId: 'motijheel', at: '2026-11-30T18:00', paidBdt: 30, product: 'sjt' },
    ],
    '2026-12',
  );
  assert.equal(s.trips, 2);
  assert.equal(s.spentBdt, 126);
  assert.equal(s.savedVsSingleTicketBdt, 14);
  assert.equal(s.averageMinutes, 31);
  assert.ok(s.kmTravelled > 20);
  assert.equal(s.topStations[0].visits, 2);
});

test('Bangla formatting', () => {
  assert.equal(toBnDigits('2026'), '২০২৬');
  assert.equal(taka(90, 'bn'), '৳৯০');
  assert.equal(taka(22.5, 'en'), '৳22.5');
  assert.equal(timeLabel('21:50', 'en'), '9:50 PM');
  assert.ok(haversineM({ lat: 0, lon: 0 }, { lat: 0, lon: 1 }) > 111_000);
});

test('bundled places snapshot is re-measured from the station and cut to the radius', async () => {
  const { placesFromSnapshot, toSnapshotPlace, parseOverpass } = await import('../places.ts');
  const center = net.byId.get('shahbag')!;
  const live = parseOverpass(
    {
      elements: [
        { type: 'node', id: 1, lat: 23.7372, lon: 90.3947, tags: { name: 'Bangladesh National Museum', tourism: 'museum' } },
        { type: 'node', id: 2, lat: 23.7500, lon: 90.3950, tags: { name: 'Far Cafe', amenity: 'cafe' } },
      ],
    },
    center,
  );
  const snap = { generatedAt: '2026-12-10T00:00:00Z', radiusM: 1500, stations: { shahbag: live.map(toSnapshotPlace) } };
  const near = placesFromSnapshot(snap, 'shahbag', center, 500);
  assert.equal(near.length, 1);
  assert.equal(near[0].name, 'Bangladesh National Museum');
  assert.ok(near[0].walkMinutes >= 1);
  assert.equal(placesFromSnapshot(snap, 'farmgate', net.byId.get('farmgate')!, 1500).length, 0);
});

test('trip timeline, impact and passport', async () => {
  const { tripTimeline, tripImpact, passportProgress, newStampsForTrip } = await import('../trip.ts');
  const tl = tripTimeline(net, 'mirpur-10', 'motijheel', 8 * 60 + 15);
  assert.equal(tl.length, 11);
  assert.equal(tl[0].time, '08:15');
  assert.ok(tl[0].isOrigin && tl.at(-1)!.isDestination);
  for (let i = 1; i < tl.length; i++) assert.ok(tl[i].minutes > tl[i - 1].minutes);
  const imp = tripImpact(net, 'mirpur-10', 'motijheel', 'rapid-pass');
  assert.equal(imp.fareBdt, 54); // 60 × 0.9
  assert.equal(imp.savedWithCardBdt, 6);
  assert.ok(imp.roadMinutes > imp.rideMinutes && imp.minutesSaved > 0);
  assert.deepEqual(newStampsForTrip({ 'mirpur-10': '2026-12-01' }, 'mirpur-10', 'motijheel'), ['motijheel']);
  assert.deepEqual(passportProgress(net, { 'mirpur-10': 'x', motijheel: 'y', kamalapur: 'z' }), { stamped: 2, total: 16, complete: false });
});
