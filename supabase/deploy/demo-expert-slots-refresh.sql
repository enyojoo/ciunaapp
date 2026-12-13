-- Gives the three DEMO experts (slug starts with demo-) fresh open times for the next 14 days, weekdays 10:00 to 15:00 Moscow time.
-- Touches only demo experts' services. Safe to re-run: it adds only times that are missing. Run again whenever the demo times have passed.
begin;
update expert_service_schedules sc set window_end_date = (now() at time zone 'Europe/Moscow')::date + 14
from expert_services x join expert_profiles e on e.id = x.expert_profile_id
where sc.expert_service_id = x.id and e.slug like 'demo-%';

insert into expert_service_slots (expert_service_id, slot_start, slot_end, status, source, schedule_id)
select x.id, s.start_at, s.start_at + interval '60 minutes', 'available', 'schedule', sc.id
from expert_services x
join expert_profiles e on e.id = x.expert_profile_id and e.slug like 'demo-%'
join expert_service_schedules sc on sc.expert_service_id = x.id
cross join lateral (
  select (((((now() at time zone 'Europe/Moscow')::date + n) + h * interval '1 hour')) at time zone 'Europe/Moscow') as start_at
  from generate_series(1, 14) n, generate_series(10, 15) h
  where extract(isodow from (now() at time zone 'Europe/Moscow')::date + n) between 1 and 5
) s
where not exists (select 1 from expert_service_slots t where t.expert_service_id = x.id and t.slot_start = s.start_at);
commit;
-- Check: select count(*) from expert_service_slots where source = 'schedule' and status = 'available' and slot_start > now();
