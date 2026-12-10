// Supabase Edge Function (Deno): builds a new dataset snapshot from the admin-edited tables
// and publishes it for the app to download. Only users with the 'admin' role may publish.
// It runs with the CALLER's JWT, so Row Level Security enforces permissions end to end.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Json = Record<string, unknown>;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: Json) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const hm = (t: string) => t.slice(0, 5);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'POST only' });
  const auth = req.headers.get('Authorization');
  if (!auth) return reply(401, { error: 'Sign in required' });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: isAdmin, error: roleErr } = await sb.rpc('is_admin', { min_role: 'admin' });
  if (roleErr || !isAdmin) return reply(403, { error: 'Admin role required' });

  const { data: base } = await sb.from('dataset_snapshots').select('payload,version').order('published_at', { ascending: false }).limit(1).single();
  if (!base) return reply(409, { error: 'No base snapshot. Run supabase/seed.sql first.' });
  const ds = structuredClone(base.payload) as Json & {
    stations: Json[];
    fares: Json & { stationOrder: string[]; matrixBdt: number[][] };
    schedule: Json & { dayTypes: Record<string, Json> };
    sources: Record<string, Json>;
    landmarks: Json & { items: Json[] };
    lines: Json[];
  };

  const [stations, names, facilities, fareTable, products, concessions, schedules, headways, sources, places] = await Promise.all([
    sb.from('stations').select('id,code,seq,card_code,status,opened,expected_opening,coord_source,areas,facilities_verified'),
    sb.from('station_translations').select('station_id,lang,name'),
    sb.from('station_facilities').select('station_id,facility'),
    sb.from('fare_tables').select('*').eq('is_current', true).single(),
    sb.from('fare_products').select('*'),
    sb.from('fare_concessions').select('*'),
    sb.from('schedules').select('*').eq('line_id', 'mrt6'),
    sb.from('headway_bands').select('*').eq('line_id', 'mrt6').order('from_time'),
    sb.from('data_sources').select('*'),
    sb.from('nearby_places').select('station_id,category_id,name_en,name_bn,verified'),
  ]);
  const failed = [stations, names, facilities, fareTable, products, concessions, schedules, headways, sources, places].find((r) => r.error);
  if (failed?.error) return reply(500, { error: failed.error.message });

  // Coordinates come from a PostGIS RPC (geography columns are not JSON-friendly).
  const { data: coords } = await sb.rpc('station_coordinates');
  const coordById = new Map<string, { lat: number; lon: number }>((coords ?? []).map((c: Json) => [c.id as string, { lat: c.lat as number, lon: c.lon as number }]));

  const nameOf = (id: string, lang: string) => names.data!.find((n) => n.station_id === id && n.lang === lang)?.name;
  ds.stations = stations.data!
    .sort((a, b) => a.seq - b.seq)
    .map((s) => {
      const prev = ds.stations.find((p) => p.id === s.id) ?? {};
      const c = coordById.get(s.id);
      return {
        ...prev,
        id: s.id,
        code: s.code,
        seq: s.seq,
        cardCode: s.card_code,
        status: s.status,
        opened: s.opened,
        ...(s.expected_opening ? { expectedOpening: s.expected_opening } : {}),
        name: { en: nameOf(s.id, 'en') ?? (prev as Json).name, bn: nameOf(s.id, 'bn') ?? (prev as Json).name },
        lat: c?.lat ?? (prev as Json).lat,
        lon: c?.lon ?? (prev as Json).lon,
        coordSource: s.coord_source,
        areas: s.areas,
        facilities: facilities.data!.filter((f) => f.station_id === s.id).map((f) => f.facility),
        facilitiesVerified: s.facilities_verified,
      };
    });

  // Fares: rebuild the matrix for the current fare table.
  const order = ds.fares.stationOrder;
  const { data: rules, error: rulesErr } = await sb.from('fare_rules').select('from_station_id,to_station_id,amount_bdt').eq('fare_version', fareTable.data!.version);
  if (rulesErr) return reply(500, { error: rulesErr.message });
  const matrix = order.map((a) => order.map((b) => (a === b ? 0 : rules!.find((r) => r.from_station_id === a && r.to_station_id === b)?.amount_bdt ?? -1)));
  if (matrix.some((row) => row.includes(-1))) return reply(422, { error: 'Fare matrix incomplete for the current fare table' });
  const ft = fareTable.data!;
  ds.fares = {
    ...ds.fares,
    version: ft.version,
    effectiveFrom: ft.effective_from,
    basis: { perKmBdt: Number(ft.per_km_bdt), minimumBdt: ft.minimum_bdt, maximumBdt: ft.maximum_bdt, rounding: 'up-to-10' },
    verification: ft.verification,
    verificationNote: ft.verification_note ?? '',
    sources: ft.source_ids,
    matrixBdt: matrix,
    products: products.data!.map((p) => ({ id: p.id, kind: p.kind, name: { en: p.name_en, bn: p.name_bn }, discountPercent: Number(p.discount_percent), notes: { en: p.notes_en ?? '', bn: p.notes_bn ?? '' }, sources: p.source_ids })),
    concessions: concessions.data!.map((c) => ({
      id: c.id, name: { en: c.name_en, bn: c.name_bn }, discountPercent: Number(c.discount_percent), appliesTo: c.applies_to, effectiveFrom: c.effective_from,
      active: c.active, requirement: { en: c.requirement_en ?? '', bn: c.requirement_bn ?? '' }, roundingConfirmed: c.rounding_confirmed, sources: c.source_ids,
    })),
  };

  // Schedules.
  const dayTypes: Record<string, Json> = {};
  for (const s of schedules.data!) {
    const d = (dayTypes[s.day_type] ??= { days: s.days, headways: [] }) as Json;
    d[s.direction] = { first: hm(s.first_departure), last: hm(s.last_departure) };
  }
  for (const h of headways.data!) {
    ((dayTypes[h.day_type]?.headways as Json[]) ?? []).push({ from: hm(h.from_time), to: hm(h.to_time), minutes: h.minutes });
  }
  ds.schedule = { ...ds.schedule, dayTypes, lastVerified: schedules.data!.map((s) => s.last_verified).sort().at(-1) };

  ds.sources = Object.fromEntries(sources.data!.map((s) => [s.id, { title: s.title, url: s.url, reliability: s.reliability, lastVerified: s.last_verified }]));
  ds.landmarks = { ...ds.landmarks, items: places.data!.map((p) => ({ stationId: p.station_id, category: p.category_id, name: { en: p.name_en, bn: p.name_bn ?? p.name_en } })) };

  // Basic invariants (the app re-validates fully and rejects anything invalid).
  const problems: string[] = [];
  for (let i = 0; i < matrix.length; i++) for (let j = 0; j < matrix.length; j++) if (matrix[i][j] !== matrix[j][i]) problems.push(`fare ${order[i]}↔${order[j]} asymmetric`);
  const line = ds.lines.find((l) => l.id === 'mrt6') as Json & { stationIds: string[] };
  for (const id of line.stationIds) if ((ds.stations.find((s) => s.id === id) as Json | undefined)?.status !== 'operational') problems.push(`route station ${id} not operational`);
  if (problems.length) return reply(422, { error: 'Validation failed', problems });

  const today = new Date().toISOString().slice(0, 10).replace(/-/g, '.');
  const { count } = await sb.from('dataset_snapshots').select('version', { count: 'exact', head: true }).like('version', `${today}%`);
  const version = `${today}-${(count ?? 0) + 1}`;
  ds.dataVersion = version;
  ds.generatedAt = new Date().toISOString();

  const { data: user } = await sb.auth.getUser();
  const { error: insErr } = await sb.from('dataset_snapshots').insert({ version, payload: ds, published_by: user.user?.id ?? null });
  if (insErr) return reply(500, { error: insErr.message });
  await sb.from('data_sync_logs').insert({ kind: 'publish-dataset', status: 'ok', details: { version, previous: base.version }, actor: user.user?.id ?? null });
  return reply(200, { ok: true, version });
});
