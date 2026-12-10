-- D-Metro schema. Reference data (stations, fares, schedules, alerts, places) is public-read
-- and admin-write. Optional user tables are private per user. No card credentials or payment
-- secrets are ever stored: saved_cards keeps only a masked identifier and a nickname.

create extension if not exists postgis;
create extension if not exists pgcrypto;

-- ---------- Provenance ----------
create table public.data_sources (
  id text primary key,
  title text not null,
  url text,
  reliability text not null check (reliability in ('official','secondary-reporting-official','secondary','community','unverified')),
  last_verified date not null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.data_sync_logs (
  id bigint generated always as identity primary key,
  kind text not null,                 -- e.g. 'publish-dataset', 'source-check'
  status text not null check (status in ('ok','warning','error')),
  details jsonb not null default '{}',
  actor uuid,
  created_at timestamptz not null default now()
);

-- ---------- Network ----------
create table public.lines (
  id text primary key,
  code text not null unique,
  name_en text not null,
  name_bn text not null,
  color text not null,
  status text not null check (status in ('operational','under-construction','planned','closed')),
  official_length_km numeric(6,2) not null,
  end_to_end_minutes int not null check (end_to_end_minutes > 0),
  source_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table public.stations (
  id text primary key,
  line_id text not null references public.lines(id) on update cascade,
  code text not null,
  seq int not null check (seq > 0),
  card_code int unique,
  status text not null check (status in ('operational','under-construction','planned','closed')),
  opened date,
  expected_opening text,
  location geography(point, 4326) not null,
  coord_source text references public.data_sources(id),
  areas text[] not null default '{}',
  facilities_verified boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (line_id, seq),
  unique (line_id, code)
);
create index stations_location_gix on public.stations using gist (location);

create table public.station_translations (
  station_id text not null references public.stations(id) on delete cascade,
  lang text not null check (lang in ('en','bn')),
  name text not null,
  description text,
  primary key (station_id, lang)
);

create table public.station_exits (
  id text primary key,
  station_id text not null references public.stations(id) on delete cascade,
  label text not null,
  side text,
  location geography(point, 4326),
  verified boolean not null default false,
  source_id text references public.data_sources(id),
  updated_at timestamptz not null default now()
);
create index station_exits_station_idx on public.station_exits(station_id);

create table public.station_facilities (
  station_id text not null references public.stations(id) on delete cascade,
  facility text not null,
  verified boolean not null default false,
  primary key (station_id, facility)
);

-- ---------- Fares ----------
create table public.fare_tables (
  version text primary key,
  effective_from date not null,
  per_km_bdt numeric(6,2) not null,
  minimum_bdt int not null,
  maximum_bdt int not null,
  verification text not null,
  verification_note text,
  source_ids text[] not null default '{}',
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index fare_tables_one_current on public.fare_tables(is_current) where is_current;

create table public.fare_rules (
  fare_version text not null references public.fare_tables(version) on delete cascade,
  from_station_id text not null references public.stations(id),
  to_station_id text not null references public.stations(id),
  amount_bdt int not null check (amount_bdt >= 0),
  primary key (fare_version, from_station_id, to_station_id),
  check (from_station_id <> to_station_id)
);

create table public.fare_products (
  id text primary key,
  kind text not null check (kind in ('single-journey','stored-value')),
  name_en text not null,
  name_bn text not null,
  discount_percent numeric(5,2) not null check (discount_percent between 0 and 100),
  notes_en text, notes_bn text,
  source_ids text[] not null default '{}'
);

create table public.fare_concessions (
  id text primary key,
  name_en text not null, name_bn text not null,
  discount_percent numeric(5,2) not null check (discount_percent between 0 and 100),
  applies_to text[] not null,
  effective_from date,
  active boolean not null default false,
  requirement_en text, requirement_bn text,
  rounding_confirmed boolean not null default false,
  source_ids text[] not null default '{}'
);

-- ---------- Schedules ----------
create table public.schedules (
  id bigint generated always as identity primary key,
  line_id text not null references public.lines(id),
  day_type text not null,
  days int[] not null,                            -- 0 = Sunday
  direction text not null check (direction in ('southbound','northbound')),
  first_departure time not null,
  last_departure time not null,
  verification text not null default 'secondary',
  last_verified date not null,
  source_ids text[] not null default '{}',
  unique (line_id, day_type, direction)
);

create table public.headway_bands (
  id bigint generated always as identity primary key,
  line_id text not null references public.lines(id),
  day_type text not null,
  from_time time not null,
  to_time time not null,
  minutes int not null check (minutes between 1 and 60),
  is_estimate boolean not null default true
);

-- ---------- Alerts & announcements ----------
create table public.service_alerts (
  id uuid primary key default gen_random_uuid(),
  title_en text not null, title_bn text not null,
  body_en text not null, body_bn text not null,
  severity text not null check (severity in ('info','minor','major','closure')),
  station_ids text[] not null default '{}',
  starts_at timestamptz,
  ends_at timestamptz,
  source_name text not null,
  source_url text,
  is_official boolean not null default false,     -- true only when copied from an operator notice
  published boolean not null default false,
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at),
  check (not is_official or source_url is not null)
);
create index service_alerts_active_idx on public.service_alerts(published, ends_at);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title_en text not null, title_bn text not null,
  body_en text not null, body_bn text not null,
  source_name text not null, source_url text,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- Places & last mile ----------
create table public.place_categories (
  id text primary key check (id in ('education','shopping','healthcare','food','government','tourism','essentials')),
  name_en text not null, name_bn text not null
);

create table public.nearby_places (
  id uuid primary key default gen_random_uuid(),
  station_id text not null references public.stations(id) on delete cascade,
  category_id text not null references public.place_categories(id),
  name_en text not null, name_bn text,
  location geography(point, 4326),
  osm_id text,
  best_exit_id text references public.station_exits(id),
  verified boolean not null default false,
  source_id text references public.data_sources(id),
  updated_at timestamptz not null default now()
);
create index nearby_places_station_idx on public.nearby_places(station_id, category_id);
create index nearby_places_location_gix on public.nearby_places using gist (location);

create table public.transport_connections (
  id uuid primary key default gen_random_uuid(),
  station_id text not null references public.stations(id) on delete cascade,
  mode text not null check (mode in ('walk','rickshaw','cng','bus','feeder-bus')),
  description_en text not null, description_bn text,
  price_min_bdt int, price_max_bdt int,
  verified boolean not null default false,
  source_id text references public.data_sources(id),
  check (price_min_bdt is null or price_max_bdt is null or price_max_bdt >= price_min_bdt),
  -- A published price must have a source.
  check (price_min_bdt is null or source_id is not null)
);

-- ---------- Published, versioned dataset consumed by the app ----------
create table public.dataset_snapshots (
  version text primary key,
  payload jsonb not null,
  published_at timestamptz not null default now(),
  published_by uuid
);

-- ---------- Optional per-user data (cloud sync; app v1 is local-only) ----------
create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  lang text check (lang in ('en','bn')),
  history_opt_in boolean not null default false,
  created_at timestamptz not null default now()
);
create table public.saved_places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('home','work','university','favourite')),
  label text not null,
  location geography(point, 4326) not null
);
create table public.favourite_routes (
  user_id uuid not null references auth.users(id) on delete cascade,
  from_station_id text not null references public.stations(id),
  to_station_id text not null references public.stations(id),
  primary key (user_id, from_station_id, to_station_id)
);
create table public.journey_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_station_id text not null references public.stations(id),
  to_station_id text not null references public.stations(id),
  travelled_at timestamptz not null,
  paid_bdt numeric(8,2),
  product text
);
create table public.saved_cards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  masked_id text not null check (masked_id ~ '^•••• [0-9A-F]{4}$'),  -- never the full IDm
  nickname text,
  kind text
);
create table public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  alerts boolean not null default true,
  low_balance boolean not null default true,
  arrival boolean not null default true,
  commute boolean not null default false
);

-- ---------- Admin roles & audit ----------
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('editor','admin')),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_pk text,
  action text not null,
  old_row jsonb,
  new_row jsonb,
  actor uuid default auth.uid(),
  at timestamptz not null default now()
);

create or replace function public.is_admin(min_role text default 'editor') returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_users a
    where a.user_id = auth.uid() and (min_role = 'editor' or a.role = 'admin')
  );
$$;

create or replace function public.audit_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_log(table_name, row_pk, action, old_row, new_row)
  values (tg_table_name,
          coalesce((to_jsonb(new) ->> 'id'), (to_jsonb(old) ->> 'id'), (to_jsonb(new) ->> 'version'), (to_jsonb(new) ->> 'station_id')),
          tg_op,
          case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $$;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

do $$
declare t text;
begin
  foreach t in array array['data_sources','lines','stations','station_translations','station_exits','station_facilities',
    'fare_tables','fare_rules','fare_products','fare_concessions','schedules','headway_bands','service_alerts',
    'announcements','nearby_places','transport_connections','dataset_snapshots','admin_users']
  loop
    execute format('create trigger %I_audit after insert or update or delete on public.%I for each row execute function public.audit_trigger()', t, t);
  end loop;
  foreach t in array array['data_sources','lines','stations','station_exits','nearby_places']
  loop
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.touch_updated_at()', t, t);
  end loop;
end $$;

-- Public view the app reads: published alerts that have not ended.
create or replace view public.active_service_alerts with (security_invoker = true) as
select id,
       jsonb_build_object('en', title_en, 'bn', title_bn) as title,
       jsonb_build_object('en', body_en, 'bn', body_bn) as body,
       severity, station_ids, starts_at, ends_at, published_at, source_url, source_name, is_official
from public.service_alerts
where published and (ends_at is null or ends_at > now());
