-- Bitbanker transfers: rate guarantee (10 minutes, renewed by the API) is separate from the QR's life (58 minutes). Payments that still arrive are honoured, never refunded.
-- Same content as supabase/migrations/20261127120000_bitbanker_payment_window.sql. Needs payment-expiry.sql. Paste into the Supabase SQL Editor.
-- Bitbanker transfers: the rate guarantee and the QR's life are two different clocks.
--  * rate_locked_until: how long the quoted amounts are guaranteed (10 minutes, renewed by the API while the market still
--    covers the payout, see api/lib/bitbanker/requote.ts).
--  * payment_expires_at: when the transfer stops waiting for payment. Bitbanker's QR stays payable for an hour and cannot be
--    cancelled, so this is 58 minutes: a QR is never open longer than its transfer. Any payment that still arrives is honoured
--    (the API settles it on the USDT that actually came in), never refunded.
-- Card payments (yookassa) keep their 15 minute window. A transfer whose money already arrived is never timed out or
-- cancelled by the timeout or by the customer's Cancel button.
begin;
set local lock_timeout = '5s';

alter table transactions add column if not exists rate_locked_until timestamptz;

create or replace function set_payment_expiry() returns trigger
language plpgsql as $$
begin
  if new.payment_expires_at is null and coalesce(new.transaction_source, 'send') <> 'hub' and new.payment_provider in ('bitbanker', 'yookassa') then
    new.payment_expires_at := coalesce(new.created_at, now()) + case when new.payment_provider = 'bitbanker' then interval '58 minutes' else interval '15 minutes' end;
  end if;
  if new.rate_locked_until is null and coalesce(new.transaction_source, 'send') <> 'hub' and new.payment_provider = 'bitbanker' then
    new.rate_locked_until := coalesce(new.created_at, now()) + interval '10 minutes';
  end if;
  return new;
end $$;

-- Transfers already waiting on a Bitbanker QR: keep them open for the QR's life, lock the rate from their creation.
update transactions set rate_locked_until = created_at + interval '10 minutes'
where payment_provider = 'bitbanker' and status = 'pending' and rate_locked_until is null;
update transactions set payment_expires_at = created_at + interval '58 minutes'
where payment_provider = 'bitbanker' and status = 'pending' and payment_expires_at is not null
  and payment_expires_at < created_at + interval '58 minutes';

create or replace function cancel_transfer(p_user uuid, p_transaction text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t record;
begin
  select * into t from transactions where upper(transaction_id) = upper(p_transaction) and user_id = p_user for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'TRANSFER_NOT_FOUND'); end if;
  if coalesce(t.transaction_source, 'send') = 'hub' then return jsonb_build_object('ok', false, 'error', 'NOT_A_TRANSFER'); end if;
  if t.status = 'cancelled' then return jsonb_build_object('ok', true, 'already', true); end if;
  if t.status <> 'pending' or coalesce(t.gateway_status, '') in ('paid', 'processing', 'succeeded', 'confirmed', 'authorized', 'amount_mismatch', 'converted') then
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
      and coalesce(gateway_status, '') not in ('paid', 'processing', 'succeeded', 'confirmed', 'authorized', 'amount_mismatch', 'converted')
    order by payment_expires_at limit p_limit for update skip locked
  loop
    update transactions set status = 'cancelled', updated_at = now() where id = r.id;
    return next r.id;
  end loop;
end $$;

revoke all on function cancel_transfer(uuid, text), expire_stale_transfers(int) from public, anon, authenticated;
grant execute on function cancel_transfer(uuid, text), expire_stale_transfers(int) to service_role;
commit;
