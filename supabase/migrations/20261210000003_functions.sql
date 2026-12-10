-- Helpers for the admin dashboard and the publish-dataset Edge Function.

-- Station coordinates as plain numbers (geography is not JSON-friendly over PostgREST).
create or replace function public.station_coordinates()
returns table (id text, lat double precision, lon double precision)
language sql stable security invoker set search_path = public as $$
  select s.id, st_y(s.location::geometry), st_x(s.location::geometry) from public.stations s;
$$;
grant execute on function public.station_coordinates() to anon, authenticated;

-- Editors move a station pin; validated to Greater Dhaka and audited by the table trigger.
create or replace function public.set_station_location(p_id text, p_lat double precision, p_lon double precision, p_source text)
returns void language plpgsql security invoker set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'editor role required' using errcode = '42501'; end if;
  if p_lat not between 23.55 and 24.05 or p_lon not between 90.2 and 90.6 then
    raise exception 'coordinates outside Greater Dhaka';
  end if;
  update public.stations set location = st_setsrid(st_makepoint(p_lon, p_lat), 4326)::geography, coord_source = p_source where id = p_id;
  if not found then raise exception 'unknown station %', p_id; end if;
end $$;
grant execute on function public.set_station_location(text, double precision, double precision, text) to authenticated;

-- Places within a radius of a station (PostGIS distance in metres).
create or replace function public.places_near_station(p_station text, p_radius_m int default 1000)
returns table (id uuid, name_en text, name_bn text, category_id text, meters double precision, verified boolean)
language sql stable security invoker set search_path = public as $$
  select p.id, p.name_en, p.name_bn, p.category_id, st_distance(p.location, s.location) as meters, p.verified
  from public.nearby_places p join public.stations s on s.id = p_station
  where p.location is not null and st_dwithin(p.location, s.location, p_radius_m)
  order by meters;
$$;
grant execute on function public.places_near_station(text, int) to anon, authenticated;
