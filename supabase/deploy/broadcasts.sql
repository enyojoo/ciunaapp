-- Office announcements. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224200000_broadcasts.sql.
-- Office announcements to customers' phones. Needs push-tokens.sql and push-preferences.sql. Safe to re-run.
begin;
set local lock_timeout = '5s';

alter table push_preferences add column if not exists announcements boolean not null default true;

create table if not exists broadcasts (
  id uuid primary key default gen_random_uuid(),
  title jsonb not null,
  body jsonb not null,
  language text,                       -- only customers using this language; null = everyone
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'cancelled')),
  recipients integer not null default 0,
  processed integer not null default 0,
  delivered integer not null default 0,
  cursor uuid,
  idempotency_key text not null unique,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists broadcasts_open on broadcasts (created_at) where status in ('queued', 'sending');
alter table broadcasts enable row level security;
revoke all on table broadcasts from public, anon, authenticated;
grant all on table broadcasts to service_role;

-- Customers with a phone to notify who have not switched announcements off.
create or replace function broadcast_audience(p_language text) returns table (user_id uuid, language text)
language sql stable security definer set search_path = public, pg_temp as $$
  select u.id, coalesce(u.preferred_language, 'en')
  from users u
  where u.deleted_at is null and coalesce(u.status, 'active') = 'active'
    and (p_language is null or coalesce(u.preferred_language, 'en') = p_language)
    and exists (select 1 from push_tokens t where t.user_id = u.id and t.enabled)
    and not exists (select 1 from push_preferences p where p.user_id = u.id and not p.announcements)
$$;

create or replace function broadcast_preview(p_language text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'recipients', (select count(*) from broadcast_audience(p_language)),
    'optedOut', (select count(*) from users u join push_preferences p on p.user_id = u.id
                  where not p.announcements and u.deleted_at is null and (p_language is null or coalesce(u.preferred_language, 'en') = p_language)))
$$;

-- At most p_daily announcements in any 24 hours, whoever sends them.
create or replace function broadcast_create(p_title jsonb, p_body jsonb, p_language text, p_actor uuid, p_key text, p_daily integer default 3)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare b broadcasts; n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('broadcast', 0));
  select * into b from broadcasts where idempotency_key = p_key;
  if found then
    if b.title <> p_title or b.body <> p_body or b.language is distinct from p_language then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return b.id;
  end if;
  if (select count(*) from broadcasts where created_at > now() - interval '24 hours' and not (status = 'cancelled' and processed = 0)) >= p_daily then
    raise exception 'BROADCAST_LIMIT';
  end if;
  select count(*) into n from broadcast_audience(p_language);
  if n = 0 then raise exception 'NO_RECIPIENTS'; end if;
  insert into broadcasts (title, body, language, recipients, idempotency_key, created_by)
    values (p_title, p_body, p_language, n, p_key, p_actor) returning * into b;
  return b.id;
end $$;

-- Hands out the next recipients of the oldest announcement and moves its place on, so nobody gets it twice.
create or replace function broadcast_next_batch(p_limit integer default 100)
returns table (broadcast_id uuid, user_id uuid, title text, body text)
language plpgsql security definer set search_path = public, pg_temp as $$
declare b broadcasts; ids uuid[];
begin
  select * into b from broadcasts where status in ('queued', 'sending') order by created_at for update skip locked limit 1;
  if not found then return; end if;
  select array_agg(x.user_id order by x.user_id) into ids from (
    select a.user_id from broadcast_audience(b.language) a where b.cursor is null or a.user_id > b.cursor order by a.user_id limit p_limit) x;
  if ids is null then
    update broadcasts set status = 'sent', finished_at = now() where id = b.id;
    return;
  end if;
  update broadcasts set status = 'sending', cursor = ids[array_length(ids, 1)], processed = processed + array_length(ids, 1) where id = b.id;
  return query
    select b.id, u.id,
      coalesce(b.title ->> coalesce(u.preferred_language, 'en'), b.title ->> 'en'),
      coalesce(b.body ->> coalesce(u.preferred_language, 'en'), b.body ->> 'en')
    from users u where u.id = any (ids);
end $$;

create or replace function broadcast_delivered(p_id uuid, p_count integer) returns void
language sql security definer set search_path = public, pg_temp as $$
  update broadcasts set delivered = delivered + p_count where id = p_id
$$;

revoke execute on function broadcast_audience(text), broadcast_preview(text), broadcast_create(jsonb, jsonb, text, uuid, text, integer),
  broadcast_next_batch(integer), broadcast_delivered(uuid, integer) from public, anon, authenticated;
grant execute on function broadcast_audience(text), broadcast_preview(text), broadcast_create(jsonb, jsonb, text, uuid, text, integer),
  broadcast_next_batch(integer), broadcast_delivered(uuid, integer) to service_role;

commit;
