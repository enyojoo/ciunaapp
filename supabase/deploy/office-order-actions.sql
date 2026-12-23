-- Office cancel and refund, disputes, booking reschedule. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224110000_office_order_actions.sql.
-- Office actions on orders after acceptance: cancel and refund (full or partial), customer disputes, booking reschedule.
-- Needs the marketplace lifecycle and seller-portal-all.sql (ledger, earnings).
begin;
set local lock_timeout = '5s';

-- Office refunds carry no attempt_id (that column stays unique for the automatic refunds, so several partial refunds are possible).
alter table marketplace_refunds alter column attempt_id drop not null;
alter table marketplace_refunds
  add column if not exists payment_attempt_id uuid references marketplace_attempts(id),
  add column if not exists request_key text,
  add column if not exists recover_from_seller boolean not null default false,
  add column if not exists seller_recovered_at timestamptz,
  add column if not exists provider_refund_id text,
  add column if not exists provider_status text;
create unique index if not exists marketplace_refunds_request_key on marketplace_refunds (request_key) where request_key is not null;
create index if not exists marketplace_refunds_order on marketplace_refunds (order_id);

-- Takes a refund's share back from the seller's earnings (proportional to what is left of the order total).
create or replace function earning_apply_refund(p_refund uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare r marketplace_refunds; e merchant_earnings; total numeric; before numeric; base numeric; frac numeric;
  take_net numeric; take_comm numeric; take_sub numeric; acct text;
begin
  select * into r from marketplace_refunds where id = p_refund for update;
  if not found or not r.recover_from_seller or r.seller_recovered_at is not null then return; end if;
  select * into e from merchant_earnings where order_id = r.order_id for update;
  if not found or e.status = 'reversed' then return; end if;
  select (snapshot #>> '{totals,total}')::numeric into total from marketplace_orders where id = r.order_id;
  select coalesce(sum(amount), 0) into before from marketplace_refunds where order_id = r.order_id and seller_recovered_at is not null;
  base := total - before;
  frac := case when base <= 0 then 1 else r.amount / base end;
  update marketplace_refunds set seller_recovered_at = now() where id = r.id;
  if frac >= 1 then perform earning_reverse(r.order_id, r.reason); return; end if;
  take_net := round(e.net * frac, 2);
  take_comm := round(e.commission * frac, 2);
  if take_net + take_comm <= 0 then return; end if;
  acct := case e.status when 'pending' then 'merchant_pending' else 'merchant_available' end;
  perform ledger_post('reverse-part:' || r.id::text, 'reversal',
    jsonb_build_array(
      jsonb_build_object('merchant_id', e.merchant_id, 'kind', acct, 'currency', e.currency, 'amount', -take_net),
      jsonb_build_object('merchant_id', null, 'kind', 'platform_fees', 'currency', e.currency, 'amount', -take_comm),
      jsonb_build_object('merchant_id', null, 'kind', 'platform_funding', 'currency', e.currency, 'amount', take_net + take_comm)),
    r.order_id, null, 'Partial refund');
  -- keep net = subtotal + delivery_fee - commission, which a later full reversal relies on
  take_sub := least(e.subtotal, take_net + take_comm);
  update merchant_earnings set net = net - take_net, commission = commission - take_comm,
    subtotal = subtotal - take_sub, delivery_fee = delivery_fee - (take_net + take_comm - take_sub) where id = e.id;
end $$;

-- A refund agreed before the order was fulfilled is taken off when the earning is recorded.
create or replace function trg_earning_apply_refunds() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare r record;
begin
  for r in select id from marketplace_refunds where order_id = new.order_id and recover_from_seller and seller_recovered_at is null order by created_at, id loop
    perform earning_apply_refund(r.id);
  end loop;
  return new;
end $$;
drop trigger if exists merchant_earnings_apply_refunds on merchant_earnings;
create trigger merchant_earnings_apply_refunds after insert on merchant_earnings for each row execute function trg_earning_apply_refunds();

-- Office cancels and/or refunds an accepted, in-progress or fulfilled order (or adds a refund to a cancelled one).
-- Records a pending refund; the money is marked returned by the existing 'refund' action.
create or replace function marketplace_office_refund(
  p_order uuid, p_actor uuid, p_amount numeric, p_reason text, p_cancel boolean, p_key text, p_recover boolean default true
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare o marketplace_orders; a marketplace_attempts; prior marketplace_refunds; rid uuid; total numeric; used numeric; cur text;
  amt numeric := coalesce(p_amount, 0); why text := trim(coalesce(p_reason, ''));
begin
  if p_actor is null then raise exception 'ADMIN_REQUIRED'; end if;
  if length(why) < 5 then raise exception 'REASON_REQUIRED'; end if;
  if length(coalesce(p_key, '')) < 8 then raise exception 'INVALID_IDEMPOTENCY_KEY'; end if;
  select * into o from marketplace_orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select * into prior from marketplace_refunds where request_key = p_key;
  if found then
    if prior.order_id <> p_order or prior.amount <> amt then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return prior.id;
  end if;
  if amt < 0 or amt <> round(amt, 2) or (amt = 0 and not p_cancel) then raise exception 'REFUND_AMOUNT_INVALID'; end if;
  -- a repeated cancel-only request is a no-op
  if p_cancel and o.fulfillment_state = 'cancelled' and amt = 0 then return null; end if;
  if p_cancel and o.fulfillment_state not in ('accepted', 'in_progress', 'fulfilled') then raise exception 'INVALID_TRANSITION'; end if;
  if not p_cancel and o.fulfillment_state not in ('accepted', 'in_progress', 'fulfilled', 'cancelled') then raise exception 'INVALID_TRANSITION'; end if;
  if o.payment_state not in ('paid', 'refund_pending', 'refunded') then raise exception 'PAYMENT_NOT_RECEIVED'; end if;
  select * into a from marketplace_attempts where order_id = o.id and state = 'succeeded' order by updated_at, created_at limit 1;
  if not found then raise exception 'PAYMENT_NOT_RECEIVED'; end if;
  total := (o.snapshot #>> '{totals,total}')::numeric;
  cur := o.snapshot #>> '{totals,payCurrency}';
  select coalesce(sum(amount), 0) into used from marketplace_refunds where order_id = o.id and coalesce(payment_attempt_id, attempt_id) = a.id;
  if amt > total - used then raise exception 'REFUND_EXCEEDS_PAID'; end if;

  perform set_config('ciuna.marketplace_transition', 'on', true);
  if p_cancel then
    update marketplace_orders set fulfillment_state = 'cancelled', overdue_at = null, attention_due_at = null where id = o.id;
    update marketplace_reservations set state = 'released' where order_id = o.id and state = 'held';
    update expert_service_slots s set status = 'available', updated_at = now() from marketplace_reservations rr
      where rr.order_id = o.id and rr.slot_id = s.id and rr.state = 'consumed' and s.slot_start > now();
    update marketplace_reservations set state = 'released' where order_id = o.id and slot_id is not null and state = 'consumed';
    update expert_bookings set status = 'cancelled', updated_at = now() where transaction_id = o.public_id;
  end if;
  if amt > 0 then
    insert into marketplace_refunds (order_id, attempt_id, payment_attempt_id, amount, currency, reason, actor_id, request_key, recover_from_seller)
      values (o.id, null, a.id, amt, cur, why, p_actor, p_key, coalesce(p_recover, true)) returning id into rid;
    update marketplace_orders set payment_state = case when p_cancel or o.fulfillment_state = 'cancelled' then 'refund_pending' else payment_state end where id = o.id;
    perform earning_apply_refund(rid);
  end if;
  update marketplace_orders set updated_at = now() where id = o.id;
  if p_cancel then
    perform marketplace_event(o.id, 'cancel', p_actor, 'Order cancelled by Ciuna.', true,
      jsonb_build_object('reason', why, 'refundAmount', amt, 'refundId', rid, 'byOffice', true, 'key', p_key));
  else
    perform marketplace_event(o.id, 'refund_approved', p_actor, 'A refund was approved.', true,
      jsonb_build_object('reason', why, 'refundAmount', amt, 'refundId', rid, 'key', p_key));
  end if;
  return rid;
end $$;

-- Customer disputes on orders that can no longer be cancelled by the customer.
create table if not exists order_disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references marketplace_orders(id),
  user_id uuid not null references users(id),
  reason text not null check (reason in ('not_received', 'not_as_described', 'damaged', 'wrong_item', 'service_not_provided', 'other')),
  message text not null check (length(trim(message)) between 5 and 2000),
  status text not null default 'open' check (status in ('open', 'under_review', 'resolved', 'rejected')),
  resolution text check (resolution is null or length(resolution) <= 2000),
  resolved_by uuid,
  resolved_at timestamptz,
  refund_id uuid references marketplace_refunds(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists order_disputes_one_open on order_disputes (order_id) where status in ('open', 'under_review');
create index if not exists order_disputes_queue on order_disputes (status, created_at);
alter table order_disputes enable row level security;
revoke all on table order_disputes from public, anon, authenticated;
grant all on table order_disputes to service_role;

-- Office moves a paid marketplace booking to another open slot of the same service.
create or replace function marketplace_office_reschedule(p_order uuid, p_actor uuid, p_slot uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare o marketplace_orders; r marketplace_reservations; old expert_service_slots; nw expert_service_slots; why text := trim(coalesce(p_reason, ''));
begin
  if p_actor is null then raise exception 'ADMIN_REQUIRED'; end if;
  if length(why) < 5 then raise exception 'REASON_REQUIRED'; end if;
  select * into o from marketplace_orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if o.line <> 'experts' or o.payment_state <> 'paid' or o.fulfillment_state not in ('awaiting_acceptance', 'accepted', 'in_progress') then raise exception 'INVALID_TRANSITION'; end if;
  select * into r from marketplace_reservations where order_id = o.id and slot_id is not null and state = 'consumed' for update;
  if not found then raise exception 'SLOT_UNAVAILABLE'; end if;
  if r.slot_id = p_slot then return; end if;
  select * into old from expert_service_slots where id = r.slot_id for update;
  select * into nw from expert_service_slots where id = p_slot for update;
  if not found or nw.expert_service_id <> old.expert_service_id or nw.status <> 'available' or nw.slot_start <= now() then raise exception 'SLOT_UNAVAILABLE'; end if;
  perform set_config('ciuna.marketplace_transition', 'on', true);
  update marketplace_reservations set state = 'released' where slot_id = nw.id and state = 'held' and expires_at <= now();
  if exists (select 1 from marketplace_reservations where slot_id = nw.id and state in ('held', 'consumed')) then raise exception 'SLOT_UNAVAILABLE'; end if;
  update marketplace_reservations set slot_id = nw.id where id = r.id;
  update expert_service_slots set status = 'booked', updated_at = now() where id = nw.id;
  if old.slot_start > now() then update expert_service_slots set status = 'available', updated_at = now() where id = old.id; end if;
  update expert_bookings set expert_service_slot_id = nw.id, slot_start = nw.slot_start, slot_end = nw.slot_end, updated_at = now() where transaction_id = o.public_id;
  -- send the reminder again for the new time, where reminders exist
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'expert_bookings' and column_name = 'reminder_sent_at') then
    execute 'update expert_bookings set reminder_sent_at = null where transaction_id = $1' using o.public_id;
  end if;
  update marketplace_orders set
    snapshot = snapshot || jsonb_build_object('slotStart', to_jsonb(nw.slot_start), 'slotEnd', to_jsonb(nw.slot_end)),
    attention_due_at = case when fulfillment_state in ('accepted', 'in_progress') then nw.slot_end else attention_due_at end,
    overdue_at = null, updated_at = now() where id = o.id;
  perform marketplace_event(o.id, 'reschedule', p_actor, 'Your booking was moved to a new time.', true,
    jsonb_build_object('reason', why, 'from', old.slot_start, 'to', nw.slot_start));
end $$;

-- Email the customer for the new Office milestones too (same function as the notify gate, with four more kinds).
create or replace function marketplace_event(p_order uuid, p_kind text, p_actor uuid, p_message text, p_visible boolean default true, p_details jsonb default '{}') returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare eid uuid;
begin
  insert into marketplace_events(order_id, kind, actor_id, message, customer_visible, details)
  values (p_order, p_kind, p_actor, p_message, p_visible, p_details - 'digitalContent')
  returning id into eid;
  if p_visible and p_kind in ('paid','proof','unknown','expire','cancel','accept','start','fulfill','refund','reacquire',
                              'refund_approved','reschedule','dispute_resolved','dispute_rejected') then
    insert into marketplace_jobs(kind, dedupe_key, payload) values ('notify', eid::text, jsonb_build_object('orderId', p_order, 'eventId', eid));
  end if;
end $$;

revoke execute on function earning_apply_refund(uuid), trg_earning_apply_refunds(),
  marketplace_office_refund(uuid, uuid, numeric, text, boolean, text, boolean),
  marketplace_office_reschedule(uuid, uuid, uuid, text) from public, anon, authenticated;
grant execute on function earning_apply_refund(uuid),
  marketplace_office_refund(uuid, uuid, numeric, text, boolean, text, boolean),
  marketplace_office_reschedule(uuid, uuid, uuid, text) to service_role;

commit;
