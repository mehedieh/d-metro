-- Row Level Security. Everything is locked by default; policies below open exactly what is needed.

do $$
declare t text;
begin
  foreach t in array array['data_sources','data_sync_logs','lines','stations','station_translations','station_exits',
    'station_facilities','fare_tables','fare_rules','fare_products','fare_concessions','schedules','headway_bands',
    'service_alerts','announcements','place_categories','nearby_places','transport_connections','dataset_snapshots',
    'user_profiles','saved_places','favourite_routes','journey_history','saved_cards','notification_preferences',
    'admin_users','audit_log']
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Reference data: anyone may read, editors may write.
do $$
declare t text;
begin
  foreach t in array array['data_sources','lines','stations','station_translations','station_exits','station_facilities',
    'fare_tables','fare_rules','fare_products','fare_concessions','schedules','headway_bands','place_categories',
    'nearby_places','transport_connections','dataset_snapshots']
  loop
    execute format('create policy "%s public read" on public.%I for select to anon, authenticated using (true)', t, t);
    execute format('create policy "%s editor write" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t, t);
  end loop;
end $$;

-- Alerts and announcements: the public sees only published rows.
create policy "alerts public read" on public.service_alerts for select to anon, authenticated using (published or public.is_admin());
create policy "alerts editor write" on public.service_alerts for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "announcements public read" on public.announcements for select to anon, authenticated using (published or public.is_admin());
create policy "announcements editor write" on public.announcements for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Publishing a dataset snapshot is restricted to full admins (it changes what every app shows).
drop policy "dataset_snapshots editor write" on public.dataset_snapshots;
create policy "dataset_snapshots admin write" on public.dataset_snapshots for all to authenticated using (public.is_admin('admin')) with check (public.is_admin('admin'));

-- Operational logs: admins only.
create policy "sync logs admin read" on public.data_sync_logs for select to authenticated using (public.is_admin());
create policy "sync logs admin write" on public.data_sync_logs for insert to authenticated with check (public.is_admin());
create policy "audit admin read" on public.audit_log for select to authenticated using (public.is_admin('admin'));
create policy "admins read roles" on public.admin_users for select to authenticated using (public.is_admin());
create policy "admins manage roles" on public.admin_users for all to authenticated using (public.is_admin('admin')) with check (public.is_admin('admin'));

-- Per-user data: owners only, including delete (user-controlled data deletion).
do $$
declare t text;
begin
  foreach t in array array['user_profiles','saved_places','favourite_routes','journey_history','saved_cards','notification_preferences']
  loop
    execute format('create policy "%s owner all" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t, t);
  end loop;
end $$;

-- Least privilege for the anon role on functions.
revoke execute on function public.audit_trigger() from anon, authenticated;
grant execute on function public.is_admin(text) to authenticated;
