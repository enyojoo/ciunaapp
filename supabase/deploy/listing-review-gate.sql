-- Only approved listings can be seen or bought. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224100000_listing_review_gate.sql.
-- Only approved listings can be seen or bought.
--  * one-time backfill: everything customers can see today is marked approved, so nothing disappears
--  * marker row in marketplace_settings: once present, the API requires review_status = 'approved' (before it, only rejected is hidden)
--  * a guard so no order can reserve an unapproved product or service, whatever the caller
-- Listings Office already rejected are NOT backfilled: they stop being sold. To see them first:
--   select id, title from hub_products where status = 'live' and review_status = 'rejected';
begin;
-- Fail fast instead of queueing behind a long-running transaction.
set local lock_timeout = '5s';

alter table expert_services
  add column if not exists reviewed_by uuid,
  add column if not exists reviewed_at timestamptz,
  add column if not exists review_reason_key text;

do $$ begin
  -- Only the first run backfills. A later run must not approve listings that are waiting for review by then.
  if not exists (select 1 from marketplace_settings where key = 'listing_review_gate') then
    update hub_products p set review_status = 'approved'
     where p.status = 'live' and p.review_status = 'pending'
       and (p.vendor_id is null or exists (select 1 from hub_vendors v where v.id = p.vendor_id and v.is_published));
    update expert_services s set review_status = 'approved'
     where s.is_published and s.review_status = 'pending'
       and exists (select 1 from expert_profiles p where p.id = s.expert_profile_id and p.is_published);
    insert into marketplace_settings (key, value) values ('listing_review_gate', jsonb_build_object('enforced_at', now()));
  end if;
end $$;

create or replace function marketplace_guard_listing_review() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.product_id is not null and exists (select 1 from hub_products where id = new.product_id and review_status <> 'approved') then
    raise exception 'CATALOG_UNAVAILABLE';
  end if;
  if new.slot_id is not null and exists (
    select 1 from expert_service_slots sl join expert_services s on s.id = sl.expert_service_id
     where sl.id = new.slot_id and s.review_status <> 'approved') then
    raise exception 'CATALOG_UNAVAILABLE';
  end if;
  return new;
end $$;
revoke all on function marketplace_guard_listing_review() from public, anon, authenticated;

drop trigger if exists marketplace_listing_review_guard on marketplace_reservations;
create trigger marketplace_listing_review_guard before insert on marketplace_reservations
  for each row execute function marketplace_guard_listing_review();

commit;
