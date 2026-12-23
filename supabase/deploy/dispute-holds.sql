-- Dispute holds on seller earnings. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224150000_dispute_holds.sql.
-- While a customer dispute is open, that order's earnings are held from payout.
-- Needs seller-portal-all.sql and office-order-actions.sql. Safe to re-run.
begin;
set local lock_timeout = '5s';

-- Moves an already released earning back to pending.
create or replace function earning_hold_for_dispute(p_order uuid, p_dispute uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare e merchant_earnings;
begin
  select * into e from merchant_earnings where order_id = p_order for update;
  if not found or e.status <> 'available' then return; end if;
  perform ledger_post('dispute-hold:' || p_dispute::text || ':' || gen_random_uuid()::text, 'release',
    jsonb_build_array(
      jsonb_build_object('merchant_id', e.merchant_id, 'kind', 'merchant_available', 'currency', e.currency, 'amount', -e.net),
      jsonb_build_object('merchant_id', e.merchant_id, 'kind', 'merchant_pending', 'currency', e.currency, 'amount', e.net)),
    p_order, null, 'Held: customer dispute');
  update merchant_earnings set status = 'pending', released_at = null where id = e.id;
end $$;

create or replace function trg_dispute_hold() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status in ('open', 'under_review') then perform earning_hold_for_dispute(new.order_id, new.id); end if;
  return new;
end $$;
drop trigger if exists order_disputes_hold on order_disputes;
create trigger order_disputes_hold after insert or update of status on order_disputes for each row execute function trg_dispute_hold();

-- Same as before, except that disputed orders wait. An earning can be released a second time after a dispute,
-- so the ledger key gets a suffix then.
create or replace function earnings_release_due() returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare e merchant_earnings; n integer := 0; k text;
begin
  for e in select * from merchant_earnings m where m.status = 'pending' and m.release_at <= now()
    and not exists (select 1 from order_disputes d where d.order_id = m.order_id and d.status in ('open', 'under_review'))
    order by m.release_at for update skip locked loop
    -- a dispute may have arrived since the list was read
    if exists (select 1 from order_disputes d where d.order_id = e.order_id and d.status in ('open', 'under_review')) then continue; end if;
    k := 'release:' || e.id::text;
    if exists (select 1 from ledger_txns where key = k) then k := k || ':' || gen_random_uuid()::text; end if;
    perform ledger_post(k, 'release',
      jsonb_build_array(
        jsonb_build_object('merchant_id', e.merchant_id, 'kind', 'merchant_pending', 'currency', e.currency, 'amount', -e.net),
        jsonb_build_object('merchant_id', e.merchant_id, 'kind', 'merchant_available', 'currency', e.currency, 'amount', e.net)),
      e.order_id, null, 'Hold ended');
    update merchant_earnings set status = 'available', released_at = now() where id = e.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- A payout requested before the dispute must not take the held money: it cannot be approved or paid while the
-- business has an open dispute and its available balance is short.
create or replace function trg_payout_dispute_hold() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status in ('approved', 'paid') and new.status is distinct from old.status
     and ledger_balance(new.merchant_id, 'merchant_available', new.currency) < 0
     and exists (select 1 from order_disputes d join marketplace_orders o on o.id = d.order_id
                  where o.merchant_id = new.merchant_id and d.status in ('open', 'under_review')) then
    raise exception 'DISPUTE_HOLD';
  end if;
  return new;
end $$;
drop trigger if exists payouts_dispute_hold on payouts;
create trigger payouts_dispute_hold before update of status on payouts for each row execute function trg_payout_dispute_hold();

-- Disputes already open when this runs.
do $$
declare d record;
begin
  for d in select id, order_id from order_disputes where status in ('open', 'under_review') loop
    perform earning_hold_for_dispute(d.order_id, d.id);
  end loop;
end $$;

revoke execute on function earning_hold_for_dispute(uuid, uuid), trg_dispute_hold(), trg_payout_dispute_hold() from public, anon, authenticated;
grant execute on function earning_hold_for_dispute(uuid, uuid) to service_role;

commit;
