-- One hour payment window for Bitbanker transfers (the QR lives one hour); transfers whose money arrived are never timed out or cancelled.
-- Same content as supabase/migrations/20261127120000_bitbanker_payment_window.sql. Needs payment-expiry.sql. Paste into the Supabase SQL Editor.
-- Bitbanker's SBP QR code stays payable for one hour, so a Bitbanker transfer now has a one hour window (online card payments
-- keep 15 minutes). A shorter window cancelled transfers while their QR could still be paid. Also: a transfer whose money
-- already arrived but needs a person (authorized, short, converted, USDT short, paid after cancel) is never cancelled by the
-- timeout or by the customer's Cancel button.
begin;
set local lock_timeout = '5s';

create or replace function set_payment_expiry() returns trigger
language plpgsql as $$
begin
  if new.payment_expires_at is null and coalesce(new.transaction_source, 'send') <> 'hub' and new.payment_provider in ('bitbanker', 'yookassa') then
    new.payment_expires_at := coalesce(new.created_at, now()) + case when new.payment_provider = 'bitbanker' then interval '60 minutes' else interval '15 minutes' end;
  end if;
  return new;
end $$;

-- Transfers still waiting on a Bitbanker QR get the longer window too.
update transactions set payment_expires_at = created_at + interval '60 minutes'
where payment_provider = 'bitbanker' and status = 'pending' and payment_expires_at is not null
  and payment_expires_at < created_at + interval '60 minutes';

create or replace function cancel_transfer(p_user uuid, p_transaction text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  select * into t from transactions where upper(transaction_id) = upper(p_transaction) and user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'TRANSFER_NOT_FOUND'); end if;
  if coalesce(t.transaction_source, 'send') = 'hub' then return jsonb_build_object('ok', false, 'error', 'NOT_A_TRANSFER'); end if;
  if t.status = 'cancelled' then return jsonb_build_object('ok', true, 'already', true); end if;
  if t.status <> 'pending' or coalesce(t.gateway_status, '') in ('paid', 'processing', 'succeeded', 'confirmed', 'authorized', 'amount_mismatch', 'converted', 'usdt_shortfall', 'paid_after_cancel') then
    return jsonb_build_object('ok', false, 'error', 'TRANSFER_NOT_CANCELLABLE');
  end if;
  update transactions set status = 'cancelled', updated_at = now() where id = t.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function expire_stale_transfers(p_limit int default 100) returns setof uuid
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select id from transactions
    where status = 'pending' and payment_expires_at is not null and payment_expires_at < now()
      and coalesce(gateway_status, '') not in ('paid', 'processing', 'succeeded', 'confirmed', 'authorized', 'amount_mismatch', 'converted', 'usdt_shortfall', 'paid_after_cancel')
    order by payment_expires_at limit p_limit for update skip locked
  loop
    update transactions set status = 'cancelled', updated_at = now() where id = r.id;
    return next r.id;
  end loop;
end $$;

revoke all on function cancel_transfer(uuid, text), expire_stale_transfers(int) from public, anon, authenticated;
grant execute on function cancel_transfer(uuid, text), expire_stale_transfers(int) to service_role;
commit;
