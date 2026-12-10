grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage on all sequences in schema public to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
insert into public.admin_users values ('00000000-0000-0000-0000-00000000000a', 'admin');
insert into public.service_alerts(title_en,title_bn,body_en,body_bn,severity,source_name,published,published_at) values ('Draft','খসড়া','x','x','info','D-Metro',false,null),('Live','চলমান','y','y','minor','D-Metro',true,now());

set role anon;
select 'anon reads stations', count(*) from public.stations;
select 'anon sees published alerts only', count(*) from public.active_service_alerts;
do $$ begin insert into public.stations(id,line_id,code,seq,status,location) values ('x','mrt6','X',99,'planned','SRID=4326;POINT(90.4 23.8)'); raise exception 'anon insert should fail'; exception when insufficient_privilege then raise notice 'OK anon insert blocked'; end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$ begin update public.fare_rules set amount_bdt = 1; if found then raise exception 'non-admin update should affect 0 rows'; end if; raise notice 'OK non-admin cannot update fares'; end $$;
insert into public.saved_cards(user_id,masked_id) values ('00000000-0000-0000-0000-00000000000b','•••• 2233');
do $$ begin insert into public.saved_cards(user_id,masked_id) values ('00000000-0000-0000-0000-00000000000b','012E4CD39A112233'); raise exception 'full IDm accepted'; exception when check_violation then raise notice 'OK full card id rejected'; end $$;
do $$ begin insert into public.saved_cards(user_id,masked_id) values ('00000000-0000-0000-0000-00000000000a','•••• AAAA'); raise exception 'cross-user insert accepted'; exception when insufficient_privilege then raise notice 'OK cross-user insert blocked'; end $$;
do $$ begin insert into public.dataset_snapshots(version,payload) values ('evil','{}'); raise exception 'editor snapshot accepted'; exception when insufficient_privilege then raise notice 'OK non-admin cannot publish dataset'; end $$;
reset role;

set role authenticated; set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
update public.fare_rules set amount_bdt = amount_bdt where from_station_id='farmgate' and to_station_id='motijheel';
select 'admin update ok, audit rows for fare_rules', count(*) from public.audit_log where table_name='fare_rules' and action='UPDATE';
select 'admin sees draft alerts', count(*) from public.service_alerts;
reset role;
