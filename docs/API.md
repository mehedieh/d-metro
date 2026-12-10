# API

D-Metro uses Supabase's auto-generated REST API (PostgREST) plus one Edge Function. All endpoints are relative to `EXPO_PUBLIC_SUPABASE_URL` and need the headers `apikey: <anon key>` and `Authorization: Bearer <anon key | user JWT>`.

## Public (used by the app)

| Method | Path | Returns |
|---|---|---|
| GET | `/rest/v1/dataset_snapshots?select=version,published_at,payload&order=published_at.desc&limit=1` | Latest published dataset (same shape as `data/metro.json`). |
| GET | `/rest/v1/active_service_alerts?select=*&order=published_at.desc` | Published alerts that haven't ended: `{ id, title{en,bn}, body{en,bn}, severity, station_ids[], starts_at, ends_at, published_at, source_name, source_url, is_official }` |
| POST | `/rest/v1/rpc/station_coordinates` | `[{ id, lat, lon }]` |
| POST | `/rest/v1/rpc/places_near_station` `{ p_station, p_radius_m }` | Curated places within a radius (PostGIS). |

Reference tables (`stations`, `station_translations`, `fare_rules`, `fare_products`, `fare_concessions`, `schedules`, `headway_bands`, `data_sources`, `nearby_places`, `transport_connections`) are publicly readable with standard PostgREST filters.

## Admin (authenticated, role-checked by RLS)

| Method | Path | Role |
|---|---|---|
| PATCH/POST/DELETE | any reference table | `editor` |
| POST | `/rest/v1/rpc/set_station_location` `{ p_id, p_lat, p_lon, p_source }` | `editor` |
| POST | `/functions/v1/publish-dataset` | `admin` — builds, validates and publishes a new snapshot; returns `{ ok, version }` or `422 { error, problems[] }` |

## Rate limiting

- Supabase applies project-level rate limits on Auth and the API gateway; the app polls alerts at most every 5 minutes and syncs the dataset once per launch.
- Third-party OSM services: geocoding is debounced (450 ms, ≥ 3 characters), places are cached 7 days per station/radius, walking routes are cached for the session.

## Deploy

```bash
supabase link --project-ref <ref>
supabase db push                     # migrations
psql "$DATABASE_URL" -f supabase/seed.sql
supabase functions deploy publish-dataset
# make yourself admin (SQL editor):
insert into public.admin_users(user_id, role) values ('<your auth user id>', 'admin');
```

Open `admin/index.html` in a browser (or host it on any static host), enter the project URL and anon key, sign in.
