-- Signed-in devices: which phone or browser each session is on and roughly where it was last used. Safe to re-run.
-- Needs customer-screens.sql. Until this runs, the app lists devices without a model name or a place.
begin;
set local lock_timeout = '5s';

create table if not exists user_session_devices (
  session_id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  device text,
  platform text,
  country text,
  city text,
  seen_at timestamptz not null default now()
);
-- A keyed fingerprint of the connection, so the same one is not looked up twice. Never the address itself.
alter table user_session_devices add column if not exists net text;
create index if not exists user_session_devices_user_idx on user_session_devices(user_id);
alter table user_session_devices enable row level security;
revoke all on table user_session_devices from public, anon, authenticated;
grant select, insert, update, delete on table user_session_devices to service_role;

-- The app says "this session is on this device, here". Only a live session of that person is recorded, and rows of
-- sessions that have ended are cleared at the same time, so no history of places is kept.
drop function if exists user_device_seen(uuid, uuid, text, text, text, text);
create or replace function user_device_seen(p_user uuid, p_session uuid, p_device text, p_platform text, p_country text, p_city text, p_net text default null)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from user_session_devices d
    where d.user_id = p_user and not exists (select 1 from auth.sessions s where s.id = d.session_id and s.user_id = p_user);
  if not exists (select 1 from auth.sessions s where s.id = p_session and s.user_id = p_user) then
    return false;
  end if;
  insert into user_session_devices as d (session_id, user_id, device, platform, country, city, net, seen_at)
    values (p_session, p_user, left(nullif(trim(p_device), ''), 60), left(p_platform, 10), left(p_country, 2), left(nullif(trim(p_city), ''), 80), left(p_net, 64), now())
  on conflict (session_id) do update
    set device = coalesce(excluded.device, d.device), platform = coalesce(excluded.platform, d.platform),
        country = excluded.country, city = excluded.city, net = excluded.net, seen_at = now()
    where d.user_id = p_user;
  return true;
end $$;

create or replace function user_devices_list(p_user uuid)
returns table (id uuid, user_agent text, device text, platform text, country text, city text, last_seen_at timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return query
    select s.id, s.user_agent::text, d.device, d.platform, d.country, d.city,
           greatest(coalesce(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at)::timestamptz, d.seen_at)
    from auth.sessions s
    left join user_session_devices d on d.session_id = s.id and d.user_id = p_user
    where s.user_id = p_user and (s.not_after is null or s.not_after > now())
    order by 7 desc
    limit 20;
end $$;

revoke all on function user_device_seen(uuid, uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function user_devices_list(uuid) from public, anon, authenticated;
grant execute on function user_device_seen(uuid, uuid, text, text, text, text, text) to service_role;
grant execute on function user_devices_list(uuid) to service_role;
commit;

-- Check: runs without an error.
select count(*) as recorded_devices from user_session_devices;
