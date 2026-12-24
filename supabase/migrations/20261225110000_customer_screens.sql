-- Customer app: a transfer attached to a support request, photos in order chat, and the list of signed-in devices.
-- Paste into the Supabase SQL Editor. Safe to re-run; needs seller-portal-all.sql and support-requests.sql first.
begin;
set local lock_timeout = '5s';

-- 1. The transfer a support request is about (its public transaction id).
alter table if exists support_requests add column if not exists transaction_ref text;

-- How many days a store keeps an order that is ready to collect (empty: no stated limit).
alter table if exists merchants add column if not exists pickup_hold_days smallint check (pickup_hold_days between 1 and 30);

-- 2. Photos in order chat. A private bucket: the API uploads and hands out short-lived signed links.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('order-attachments', 'order-attachments', false)
      on conflict (id) do nothing;
  end if;
end $$;

-- A photo is uploaded first (message_id empty), then attached to the message sent with it.
create table if not exists order_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  order_id uuid not null references marketplace_orders(id) on delete cascade,
  message_id bigint references order_messages(id) on delete cascade,
  path text not null unique,
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes integer not null check (bytes between 1 and 8388608),
  created_at timestamptz not null default now()
);
create index if not exists order_attachments_order_idx on order_attachments (order_id);
create index if not exists order_attachments_message_idx on order_attachments (message_id) where message_id is not null;
alter table order_attachments enable row level security;

-- 3. Signed-in devices. These read and end rows of the sign-in service's own session table; only the API may call them.
create or replace function user_sessions_list(p_user uuid)
returns table (id uuid, user_agent text, created_at timestamptz, last_seen_at timestamptz)
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  return query
    select s.id, s.user_agent::text, s.created_at::timestamptz,
           coalesce(s.refreshed_at at time zone 'utc', s.updated_at, s.created_at)::timestamptz
    from auth.sessions s
    where s.user_id = p_user and (s.not_after is null or s.not_after > now())
    order by 4 desc
    limit 20;
end $$;

-- Ending a session stops it from renewing; its current access token lapses within the hour.
create or replace function user_session_revoke(p_user uuid, p_session uuid)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  delete from auth.sessions s where s.id = p_session and s.user_id = p_user;
  get diagnostics n = row_count;
  return n > 0;
end $$;

revoke all on function user_sessions_list(uuid) from public, anon, authenticated;
revoke all on function user_session_revoke(uuid, uuid) from public, anon, authenticated;
grant execute on function user_sessions_list(uuid) to service_role;
grant execute on function user_session_revoke(uuid, uuid) to service_role;
commit;
