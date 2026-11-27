-- Pickup points with time slots, delivery requests, and the Office logistics views. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261117100000_pickup_and_delivery_requests.sql. Needs seller-portal-all.sql (merchants, seller alerts) first.
-- Pickup points with time slots, and delivery requests (MVP logistics, no courier API).
-- Plan: docs/build-plan/pickup-and-delivery-request.md
--  * vendor_pickup_points: several pickup points per store, optional weekly hours and slot settings
--  * hub_vendors.delivery_requests_enabled: the store accepts delivery requests (seller arranges a carrier)
--  * marketplace_orders: pickup point, slot, handover code; fulfillment_mode gains 'delivery_request'
--  * marketplace_order_delivery: what the seller arranged (carrier, cost, time, tracking link)
--  * marketplace_create_order: checks the point and enforces slot capacity under a lock
--  * marketplace_pickup_ready / marketplace_handover / marketplace_arrange_delivery: seller actions
--  * marketplace_claim_pickup_reminders / marketplace_claim_delivery_nudges: what the per-minute job sends
--  * marketplace_logistics_exceptions / marketplace_logistics_stats: Office exception list and analytics
--  * marketplace_add_note: an internal Office note on an order (never shown to the buyer or the seller)
begin;
-- Fail fast instead of queueing behind a long-running transaction (a queued ALTER blocks every later query on that table).
-- If this errors with a lock timeout, nothing was changed: run it again a minute later.
set local lock_timeout = '5s';

alter table hub_vendors add column if not exists delivery_requests_enabled boolean not null default false;

create table if not exists vendor_pickup_points (
 id uuid primary key default gen_random_uuid(),
 vendor_id uuid not null references hub_vendors(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 80),
 address text not null check(length(trim(address)) between 3 and 300),
 note text check(note is null or length(note) <= 500),
 -- Free-text hours kept from the old single pickup location; shown when no weekly schedule is set.
 hours_text text check(hours_text is null or length(hours_text) <= 200),
 -- Weekly schedule in the same shape as hub_vendors.opening_hours. Empty means no slots: the buyer just sees the hours text.
 schedule jsonb not null default '{}',
 time_zone text not null default 'Europe/Moscow',
 slot_minutes integer not null default 30 check(slot_minutes in (15,30,60)),
 prep_minutes integer not null default 30 check(prep_minutes between 0 and 1440),
 days_ahead integer not null default 3 check(days_ahead between 1 and 14),
 capacity integer not null default 2 check(capacity between 1 and 50),
 active boolean not null default true,
 sort integer not null default 0,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(vendor_id, name)
);
create index if not exists vendor_pickup_points_vendor on vendor_pickup_points(vendor_id, active, sort);

-- One point per store that already has a pickup location. No schedule, so it behaves exactly as before (text hours, no slot step).
insert into vendor_pickup_points(vendor_id, name, address, hours_text, time_zone)
select v.id, 'Pickup', left(trim(v.pickup_location), 300), nullif(left(trim(coalesce(v.pickup_hours,'')), 200), ''), 'Europe/Moscow'
from hub_vendors v
where length(trim(coalesce(v.pickup_location,''))) >= 3
on conflict (vendor_id, name) do nothing;

alter table marketplace_orders
 add column if not exists pickup_point_id uuid references vendor_pickup_points(id),
 add column if not exists pickup_slot_start timestamptz,
 add column if not exists pickup_slot_end timestamptz,
 add column if not exists pickup_code text check(pickup_code is null or pickup_code ~ '^[0-9]{4}$'),
 -- Set when the one-hour pickup reminder or the "arrange delivery" nudge has been sent, so each goes out once.
 add column if not exists pickup_reminder_sent_at timestamptz,
 add column if not exists delivery_nudge_sent_at timestamptz;
create index if not exists marketplace_orders_pickup_slot on marketplace_orders(pickup_point_id, pickup_slot_start) where pickup_point_id is not null;

-- The column check from the lifecycle migration is unnamed, so Postgres named it <table>_<column>_check. Drop only that one.
alter table marketplace_orders drop constraint if exists marketplace_orders_fulfillment_mode_check;
alter table marketplace_orders add constraint marketplace_orders_fulfillment_mode_check
 check(fulfillment_mode in ('delivery','pickup','delivery_request','digital','online_appointment','in_person_appointment'));

create table if not exists marketplace_order_delivery (
 order_id uuid primary key references marketplace_orders(id) on delete cascade,
 carrier text not null check(length(trim(carrier)) between 1 and 80),
 fee_amount numeric(14,2) check(fee_amount is null or fee_amount >= 0),
 fee_currency text check(fee_currency is null or fee_currency ~ '^[A-Z]{3}$'),
 eta_text text check(eta_text is null or length(eta_text) <= 120),
 tracking_url text check(tracking_url is null or (length(tracking_url) <= 500 and tracking_url ~* '^https?://')),
 tracking_ref text check(tracking_ref is null or length(tracking_ref) <= 120),
 note text check(note is null or length(note) <= 500),
 arranged_by uuid,
 arranged_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);

do $$ declare t text; begin
 foreach t in array array['vendor_pickup_points','marketplace_order_delivery'] loop
  execute format('alter table %I enable row level security', t);
  execute format('revoke all on table %I from public, anon, authenticated', t);
  execute format('grant all on table %I to service_role', t);
 end loop;
end $$;

-- Replaces the version in 20260925090000_marketplace_lifecycle.sql (same signature). Changes are marked by the pickup and delivery_request blocks.
create or replace function marketplace_create_order(p_user uuid,p_quote uuid,p_key text,p_hash text,p_contact jsonb,p_rail text,p_method uuid,p_mode text,p_public text)
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare q marketplace_quotes; o marketplace_orders; pr hub_products; sl expert_service_slots;
 item jsonb; pay jsonb; snap jsonb; method jsonb; oid uuid; tid uuid; aid uuid; cid uuid; held bigint; deadline timestamptz; mins integer;
 pp vendor_pickup_points; lt timestamp; lmin integer; pslot_start timestamptz; pslot_end timestamptz; taken bigint; pcode text;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text||p_key,0));
 select * into o from marketplace_orders where user_id=p_user and request_key=p_key;
 if found then
 if o.request_hash<>p_hash then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
 return o.id;
 end if;
 select * into q from marketplace_quotes where id=p_quote and user_id=p_user for update;
 if not found or q.expires_at<=now() then raise exception 'QUOTE_EXPIRED'; end if;
 if exists(select 1 from marketplace_orders where quote_id=p_quote) then raise exception 'QUOTE_ALREADY_USED'; end if;
 pay:=q.payload; snap:=pay->'snapshot';
 if p_rail not in ('manual','yookassa') or p_mode not in ('embedded','native') then raise exception 'INVALID_PAYMENT_METHOD'; end if;
 select value into method from jsonb_array_elements(snap->'methods') where value->>'rail'=p_rail and (p_rail='yookassa' or value->>'id'=p_method::text) limit 1;
 if method is null then raise exception 'INVALID_PAYMENT_METHOD'; end if;
 if p_rail='manual' and not exists(select 1 from payment_methods where id=p_method and status='active' and coalesce(provider,'manual')='manual' and upper(currency)=snap#>>'{totals,payCurrency}' and to_jsonb(payment_methods)=pay->'methodRows'->p_method::text) then raise exception 'PAYMENT_METHOD_CHANGED'; end if;
 if pay->'rateRow' is not null then
 perform 1 from exchange_rates where id=(pay#>>'{rateRow,id}')::uuid and status='active' and to_jsonb(exchange_rates)=pay->'rateRow' for share;
 if not found then raise exception 'PRICE_CHANGED'; end if;
 end if;
 cid:=nullif(pay->>'cartId','')::uuid;
 if cid is not null then
 perform 1 from hub_carts where id=cid and user_id=p_user and status='active' for update;
 if not found then raise exception 'CART_CONVERTED'; end if;
 if (select coalesce(jsonb_agg(jsonb_build_object('id',hub_product_id,'quantity',quantity) order by hub_product_id),'[]') from hub_cart_items where cart_id=cid) <> pay->'cartItems' then raise exception 'CART_CHANGED'; end if;
 end if;
 if pay->>'vendorId' is not null then
 perform 1 from hub_vendors where id=(pay->>'vendorId')::uuid and is_published and updated_at=(pay->>'vendorVersion')::timestamptz for share;
 if not found then raise exception 'CATALOG_CHANGED'; end if;
 end if;
 if snap->>'fulfillmentMode'='delivery' then
 perform 1 from marketplace_zones where id=(snap->>'deliveryZoneId')::uuid and active and to_jsonb(marketplace_zones)=pay->'zoneRow' for share;
 if not found then raise exception 'DELIVERY_UNAVAILABLE'; end if;
 end if;
 if snap->>'fulfillmentMode'='delivery_request' then
 perform 1 from hub_vendors where id=(pay->>'vendorId')::uuid and delivery_requests_enabled;
 if not found then raise exception 'DELIVERY_UNAVAILABLE'; end if;
 end if;
 if snap->>'fulfillmentMode'='pickup' then
 select * into pp from vendor_pickup_points where id=nullif(snap->>'pickupPointId','')::uuid;
 if not found or not pp.active or pp.vendor_id is distinct from (pay->>'vendorId')::uuid then raise exception 'PICKUP_UNAVAILABLE'; end if;
 if nullif(snap->>'pickupSlotStart','') is not null then
 pslot_start:=(snap->>'pickupSlotStart')::timestamptz; pslot_end:=(snap->>'pickupSlotEnd')::timestamptz;
 -- One slot is taken by one buyer at a time: the lock makes the count and the insert below a single step.
 perform pg_advisory_xact_lock(hashtextextended('pickup:'||pp.id::text||':'||pslot_start::text,0));
 if pslot_start<now()+make_interval(mins=>pp.prep_minutes) then raise exception 'SLOT_UNAVAILABLE'; end if;
 -- The quote may be older than the seller's last edit: the slot must still sit on the point's current hours and slot length.
 lt:=pslot_start at time zone pp.time_zone; lmin:=(extract(hour from lt)*60+extract(minute from lt))::int;
 if not exists(select 1 from (select split_part(r->>'open',':',1)::int*60+split_part(r->>'open',':',2)::int as o, split_part(r->>'close',':',1)::int*60+split_part(r->>'close',':',2)::int as c
   from jsonb_array_elements(coalesce(pp.schedule->((array['mon','tue','wed','thu','fri','sat','sun'])[extract(isodow from lt)::int]),'[]'::jsonb)) r) x
   where lmin>=x.o and lmin+pp.slot_minutes<=x.c and (lmin-x.o)%pp.slot_minutes=0) then raise exception 'SLOT_UNAVAILABLE'; end if;
 select count(*) into taken from marketplace_orders where pickup_point_id=pp.id and pickup_slot_start=pslot_start and fulfillment_state<>'cancelled'
 and (payment_state in ('paid','processing','refund_pending') or (payment_state='awaiting_payment' and payment_deadline>now()));
 if taken>=pp.capacity then raise exception 'SLOT_FULL'; end if;
 elsif pp.schedule<>'{}'::jsonb then raise exception 'SLOT_REQUIRED'; end if;
 -- Advisory: the code helps a buyer and a seller agree the right order was collected; the seller can still hand over with a reason.
 pcode:=lpad((('x'||substr(replace(gen_random_uuid()::text,'-',''),1,7))::bit(28)::bigint % 10000)::text,4,'0');
 end if;
 for item in select value from jsonb_array_elements(snap->'lines') order by value->>'productId' loop
 if item->>'productId' is not null then
 select * into pr from hub_products where id=(item->>'productId')::uuid for update;
 if not found or pr.status<>'live' or pr.sold_out then raise exception 'OUT_OF_STOCK'; end if;
 if pr.updated_at<>(pay->'productVersions'->>pr.id::text)::timestamptz then raise exception 'PRICE_CHANGED'; end if;
 -- Expired holds cannot block new buyers; their late payments take the exception path.
 update marketplace_reservations set state='released' where product_id=pr.id and state='held' and expires_at<=now();
 select coalesce(sum(quantity),0) into held from marketplace_reservations where product_id=pr.id and state='held';
 if pr.stock_quantity is not null and pr.stock_quantity-held < (item->>'quantity')::integer then raise exception 'OUT_OF_STOCK'; end if;
 end if;
 end loop;
 if pay->>'slotId' is not null then
 select * into sl from expert_service_slots where id=(pay->>'slotId')::uuid for update;
 if not found or sl.slot_start is distinct from (snap->>'slotStart')::timestamptz or sl.slot_end is distinct from (snap->>'slotEnd')::timestamptz or sl.status<>'available' or sl.slot_start <= now()+make_interval(mins=>coalesce((pay->>'leadMinutes')::integer,120)) then raise exception 'SLOT_UNAVAILABLE'; end if;
 perform 1 from expert_services s join expert_profiles p on p.id=s.expert_profile_id where s.id=sl.expert_service_id and s.is_published and p.is_published and s.updated_at=(pay->>'serviceVersion')::timestamptz and p.updated_at=(pay->>'profileVersion')::timestamptz for share of s,p;
 if not found then raise exception 'CATALOG_CHANGED'; end if;
 update marketplace_reservations set state='released' where slot_id=sl.id and state='held' and expires_at<=now();
 if exists(select 1 from marketplace_reservations where slot_id=sl.id and state in ('held','consumed')) then raise exception 'SLOT_UNAVAILABLE'; end if;
 end if;
 mins:=case when p_rail='yookassa' then 15 when snap->>'line'='food' then 30 when snap->>'line'='experts' then 60 else 120 end;
 deadline:=now()+make_interval(mins=>mins);
 if sl.id is not null then deadline:=least(deadline,sl.slot_start-make_interval(mins=>coalesce((pay->>'cutoffMinutes')::integer,60))); end if;
 if deadline<=now() then raise exception 'SLOT_UNAVAILABLE'; end if;
 insert into transactions(transaction_id,user_id,send_amount,send_currency,receive_amount,receive_currency,exchange_rate,fee_amount,fee_type,total_amount,status,fulfillment_type,transaction_source,hub_snapshot,hub_fee_amount,payment_provider,logistics_fee_amount,delivery_address_line,delivery_phone)
 values(p_public,p_user,round((snap#>>'{totals,subtotal}')::numeric/(snap#>>'{totals,exchangeRate}')::numeric,2),snap#>>'{totals,payCurrency}',(snap#>>'{totals,subtotal}')::numeric,snap#>>'{totals,productCurrency}',(snap#>>'{totals,exchangeRate}')::numeric,(snap#>>'{totals,corridorFee}')::numeric,'fixed',(snap#>>'{totals,total}')::numeric,'pending','bank_transfer','hub',jsonb_build_object('productTitle',snap->>'title','contactName',p_contact->>'contactName','contactPhone',p_contact->>'contactPhone','items',snap->'lines'),round((snap#>>'{totals,marketplaceFee}')::numeric/(snap#>>'{totals,exchangeRate}')::numeric,2),p_rail,round((snap#>>'{totals,deliveryFee}')::numeric/(snap#>>'{totals,exchangeRate}')::numeric,2),p_contact->>'deliveryAddressLine',p_contact->>'contactPhone') returning id into tid;
 insert into marketplace_orders(transaction_id,public_id,user_id,quote_id,cart_id,line,fulfillment_mode,snapshot,payment_deadline,request_key,request_hash,owner_team,pickup_point_id,pickup_slot_start,pickup_slot_end,pickup_code)
 values(tid,p_public,p_user,p_quote,cid,snap->>'line',snap->>'fulfillmentMode',snap||p_contact,deadline,p_key,p_hash,coalesce(nullif(pay->>'ownerTeam',''),'operations'),pp.id,pslot_start,pslot_end,pcode) returning id into oid;
 for item in select value from jsonb_array_elements(snap->'lines') loop
 insert into hub_order_items(transaction_id,hub_product_id,title,unit_price,currency,quantity,line_total)
 values(tid,(item->>'productId')::uuid,item->>'title',(item->>'unitPrice')::numeric,snap#>>'{totals,productCurrency}',(item->>'quantity')::integer,round((item->>'unitPrice')::numeric*(item->>'quantity')::integer,2));
 if item->>'productId' is not null then insert into marketplace_reservations(order_id,product_id,quantity,expires_at) values(oid,(item->>'productId')::uuid,(item->>'quantity')::integer,deadline); end if;
 end loop;
 if sl.id is not null then
 insert into marketplace_reservations(order_id,slot_id,quantity,expires_at) values(oid,sl.id,1,deadline);
 insert into expert_bookings(user_id,expert_profile_id,expert_service_id,expert_service_slot_id,status,slot_start,slot_end,transaction_id,pricing_type_snapshot,message)
 values(p_user,(pay->>'profileId')::uuid,sl.expert_service_id,sl.id,'pending',sl.slot_start,sl.slot_end,p_public,pay->>'pricingType',p_contact->>'note');
 end if;
 insert into marketplace_attempts(order_id,rail,method_id,confirmation_mode,instructions,amount,currency) values(oid,p_rail,p_method,p_mode,coalesce(method->'instructions','{}'),(snap#>>'{totals,total}')::numeric,snap#>>'{totals,payCurrency}') returning id into aid;
 if cid is not null then update hub_carts set status='converted',updated_at=now() where id=cid; end if;
 insert into marketplace_jobs(kind,dedupe_key,payload,available_at) values('expire','expire:'||oid,jsonb_build_object('orderId',oid),deadline);
 if p_rail='yookassa' then insert into marketplace_jobs(kind,dedupe_key,payload) values('reconcile','reconcile:'||aid,jsonb_build_object('attemptId',aid)); end if;
 perform marketplace_event(oid,'created',p_user,'Order placed. Awaiting payment.');
 return oid;
end $$;

-- Seller: the pickup order is packed and waiting. Customer-visible event; the push is sent from the event.
create or replace function marketplace_pickup_ready(p_order uuid, p_actor uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare o marketplace_orders;
begin
 select * into o from marketplace_orders where id=p_order for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 if o.fulfillment_mode<>'pickup' or o.payment_state<>'paid' or o.fulfillment_state not in ('accepted','in_progress') or o.exception_reason is not null then raise exception 'INVALID_TRANSITION'; end if;
 if exists(select 1 from marketplace_events where order_id=o.id and kind='ready') then return; end if;
 perform marketplace_event(o.id,'ready',p_actor,'Ready for pickup.',true,'{}');
 update marketplace_orders set updated_at=now() where id=o.id;
end $$;

-- Seller: hand the order over. With a code, it must match the buyer's code; without one, a reason is required.
-- Orders placed before codes existed have no code and need neither. Completes the order through marketplace_transition.
create or replace function marketplace_handover(p_order uuid, p_actor uuid, p_code text, p_reason text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare o marketplace_orders; with_code boolean; reason text:=nullif(trim(coalesce(p_reason,'')),'');
begin
 select * into o from marketplace_orders where id=p_order for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 if o.fulfillment_mode<>'pickup' or o.payment_state<>'paid' or o.fulfillment_state not in ('accepted','in_progress') or o.exception_reason is not null then raise exception 'INVALID_TRANSITION'; end if;
 if o.pickup_code is null then
  with_code:=false;
 elsif nullif(trim(coalesce(p_code,'')),'') is not null then
  if trim(p_code)<>o.pickup_code then raise exception 'PICKUP_CODE_INVALID'; end if;
  with_code:=true;
 else
  if reason is null or length(reason)<3 then raise exception 'REASON_REQUIRED'; end if;
  with_code:=false;
 end if;
 perform marketplace_transition(o.id,'fulfill',p_actor,jsonb_build_object('note',case when with_code then 'Handed over with pickup code.' when reason is not null then 'Handed over without code: '||left(reason,300) else 'Handed over.' end));
 perform marketplace_event(o.id,'handed_over',p_actor,case when with_code then 'Collected with pickup code.' else 'Handed over without a code.' end,false,jsonb_build_object('withCode',with_code,'reason',reason));
end $$;

-- Seller: record how the delivery request is being sent. First call is 'delivery_arranged', later ones 'delivery_updated'.
create or replace function marketplace_arrange_delivery(p_order uuid, p_actor uuid, p_data jsonb) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare o marketplace_orders; had boolean; carrier text:=trim(coalesce(p_data->>'carrier',''));
begin
 select * into o from marketplace_orders where id=p_order for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 if o.fulfillment_mode<>'delivery_request' or o.payment_state<>'paid' or o.fulfillment_state not in ('accepted','in_progress') or o.exception_reason is not null then raise exception 'INVALID_TRANSITION'; end if;
 if carrier='' then raise exception 'CARRIER_REQUIRED'; end if;
 had:=exists(select 1 from marketplace_order_delivery where order_id=o.id);
 insert into marketplace_order_delivery(order_id,carrier,fee_amount,fee_currency,eta_text,tracking_url,tracking_ref,note,arranged_by)
 values(o.id,left(carrier,80),nullif(p_data->>'feeAmount','')::numeric,nullif(upper(p_data->>'feeCurrency'),''),nullif(trim(coalesce(p_data->>'etaText','')),''),nullif(trim(coalesce(p_data->>'trackingUrl','')),''),nullif(trim(coalesce(p_data->>'trackingRef','')),''),nullif(trim(coalesce(p_data->>'note','')),''),p_actor)
 on conflict (order_id) do update set carrier=excluded.carrier,fee_amount=excluded.fee_amount,fee_currency=excluded.fee_currency,eta_text=excluded.eta_text,tracking_url=excluded.tracking_url,tracking_ref=excluded.tracking_ref,note=excluded.note,arranged_by=excluded.arranged_by,updated_at=now();
 perform marketplace_event(o.id,case when had then 'delivery_updated' else 'delivery_arranged' end,p_actor,case when had then 'Delivery details updated.' else 'Delivery arranged.' end,true,jsonb_build_object('carrier',left(carrier,80)));
 update marketplace_orders set updated_at=now() where id=o.id;
end $$;

-- Pickup reminder: paid pickup orders whose slot starts within the window, each claimed once. Skips cancelled and completed orders.
create or replace function marketplace_claim_pickup_reminders(p_from timestamptz, p_to timestamptz, p_limit integer default 100)
returns table(order_id uuid, user_id uuid, public_id text, slot_start timestamptz, snapshot jsonb)
language plpgsql security definer set search_path=public,pg_temp as $$
begin
 return query
 update marketplace_orders o set pickup_reminder_sent_at=now()
 where o.id in (
  select x.id from marketplace_orders x
  where x.fulfillment_mode='pickup' and x.payment_state='paid' and x.fulfillment_state in ('awaiting_acceptance','accepted','in_progress')
   and x.pickup_slot_start>p_from and x.pickup_slot_start<=p_to and x.pickup_reminder_sent_at is null
  order by x.pickup_slot_start limit p_limit for update skip locked)
 returning o.id, o.user_id, o.public_id, o.pickup_slot_start, o.snapshot;
end $$;

-- Seller alert kind for a delivery request nobody has arranged: goes to the people who handle orders, like a new order.
create or replace function seller_roles_for(p_kind text) returns text[] language sql immutable as $$
  select case
    when p_kind in ('order_new', 'booking_new', 'message_new', 'delivery_unarranged') then array['owner', 'manager', 'staff']
    when p_kind = 'payout_update' then array['owner', 'finance']
    else array['owner', 'manager']
  end
$$;

-- Delivery nudge: a paid delivery request that was accepted at least p_after ago and still has no carrier recorded. One alert per order.
create or replace function marketplace_claim_delivery_nudges(p_after interval default interval '3 hours', p_limit integer default 100) returns integer
language plpgsql security definer set search_path=public,pg_temp as $$
declare o record; n integer:=0;
begin
 for o in
  select x.id, x.public_id, x.merchant_id, x.snapshot from marketplace_orders x
  where x.fulfillment_mode='delivery_request' and x.payment_state='paid' and x.fulfillment_state in ('accepted','in_progress')
   and x.exception_reason is null and x.delivery_nudge_sent_at is null and x.merchant_id is not null
   and not exists(select 1 from marketplace_order_delivery d where d.order_id=x.id)
   and exists(select 1 from marketplace_events e where e.order_id=x.id and e.kind='accept' and e.created_at<=now()-p_after)
  order by x.created_at limit p_limit for update skip locked
 loop
  update marketplace_orders set delivery_nudge_sent_at=now() where id=o.id;
  perform seller_notify(o.merchant_id,'delivery_unarranged',jsonb_build_object('orderId',o.id,'publicId',o.public_id,'title',o.snapshot->>'title','buyer',o.snapshot->>'contactName'),'delivery-unarranged:'||o.id);
  n:=n+1;
 end loop;
 return n;
end $$;

-- Office exceptions: delivery requests nobody arranged, pickups nobody collected, and slots holding more paid orders than the point's capacity
-- (which happens when a seller lowers the capacity after orders came in).
create or replace function marketplace_logistics_exceptions(p_nudge_hours integer default 3, p_grace_minutes integer default 120)
returns table(order_id uuid, public_id text, kind text, since timestamptz, merchant_id uuid, title text)
language sql stable security definer set search_path=public,pg_temp as $$
 select o.id, o.public_id, 'delivery_not_arranged'::text, a.at, o.merchant_id, (o.snapshot->>'title')::text
  from marketplace_orders o
  cross join lateral (select min(e.created_at) as at from marketplace_events e where e.order_id=o.id and e.kind='accept') a
  where o.fulfillment_mode='delivery_request' and o.payment_state='paid' and o.fulfillment_state in ('accepted','in_progress')
   and a.at is not null and a.at<=now()-make_interval(hours=>p_nudge_hours)
   and not exists(select 1 from marketplace_order_delivery d where d.order_id=o.id)
 union all
 select o.id, o.public_id, 'not_collected'::text, o.pickup_slot_end, o.merchant_id, (o.snapshot->>'title')::text
  from marketplace_orders o
  where o.fulfillment_mode='pickup' and o.payment_state='paid' and o.fulfillment_state in ('accepted','in_progress')
   and o.pickup_slot_end is not null and o.pickup_slot_end<=now()-make_interval(mins=>p_grace_minutes)
 union all
 select o.id, o.public_id, 'slot_conflict'::text, o.pickup_slot_start, o.merchant_id, (o.snapshot->>'title')::text
  from marketplace_orders o join vendor_pickup_points p on p.id=o.pickup_point_id
  where o.fulfillment_mode='pickup' and o.payment_state='paid' and o.fulfillment_state in ('awaiting_acceptance','accepted','in_progress')
   and o.pickup_slot_start>now()
   and (select count(*) from marketplace_orders x where x.pickup_point_id=o.pickup_point_id and x.pickup_slot_start=o.pickup_slot_start and x.payment_state='paid' and x.fulfillment_state<>'cancelled')>p.capacity
 order by 4
$$;

-- Office analytics for the logistics panel: how orders split by way of receiving, how many pickups were never collected,
-- the median wait from payment to a carrier being recorded, and an approximate checkout funnel. Counts paid orders created in the range.
create or replace function marketplace_logistics_stats(p_from timestamptz, p_to timestamptz, p_grace_minutes integer default 120) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare r jsonb; med numeric;
begin
 if p_to<=p_from then raise exception 'RANGE_INVALID'; end if;
 select jsonb_build_object(
  'orders', jsonb_build_object('pickup',count(*) filter (where fulfillment_mode='pickup'),'deliveryRequest',count(*) filter (where fulfillment_mode='delivery_request'),'zoneDelivery',count(*) filter (where fulfillment_mode='delivery')),
  'collected', count(*) filter (where fulfillment_mode='pickup' and fulfillment_state='fulfilled'),
  'notCollected', count(*) filter (where fulfillment_mode='pickup' and fulfillment_state in ('accepted','in_progress') and pickup_slot_end<=now()-make_interval(mins=>p_grace_minutes)),
  'deliveryRequestsArranged', count(*) filter (where fulfillment_mode='delivery_request' and exists(select 1 from marketplace_order_delivery d where d.order_id=marketplace_orders.id)),
  'deliveryRequestsWaiting', count(*) filter (where fulfillment_mode='delivery_request' and fulfillment_state in ('accepted','in_progress') and not exists(select 1 from marketplace_order_delivery d where d.order_id=marketplace_orders.id))
 ) into r from marketplace_orders where payment_state in ('paid','refund_pending','refunded') and created_at>=p_from and created_at<p_to;
 select percentile_cont(0.5) within group (order by extract(epoch from (a.created_at-p.created_at))/60) into med
  from marketplace_events a join marketplace_events p on p.order_id=a.order_id and p.kind='paid'
  where a.kind='delivery_arranged' and a.created_at>=p_from and a.created_at<p_to;
 -- Checkout funnel, approximate: buyers who opened checkout with each way of receiving (a quote was made) against buyers who placed an order with it.
 -- A buyer who placed one order and abandoned another counts as placed, so drop is a floor, not an exact figure.
 r := r || jsonb_build_object('checkout', (
  select jsonb_object_agg(m.key, jsonb_build_object(
   'started', (select count(distinct qq.user_id) from marketplace_quotes qq where qq.created_at>=p_from and qq.created_at<p_to and qq.payload#>>'{snapshot,fulfillmentMode}'=m.mode),
   'placed', (select count(distinct oo.user_id) from marketplace_orders oo where oo.created_at>=p_from and oo.created_at<p_to and oo.fulfillment_mode=m.mode)))
  from (values ('pickup','pickup'),('deliveryRequest','delivery_request'),('zoneDelivery','delivery')) as m(key, mode)));
 return r || jsonb_build_object('medianMinutesToArranged', case when med is null then null else round(med,1) end);
end $$;

-- Internal Office note on an order. Stored as an event the customer cannot see, so it shows in Office's timeline with who wrote it and when.
create or replace function marketplace_add_note(p_order uuid, p_actor uuid, p_text text) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare t text:=trim(coalesce(p_text,''));
begin
 if not exists(select 1 from marketplace_orders where id=p_order) then raise exception 'ORDER_NOT_FOUND'; end if;
 if length(t)<1 then raise exception 'NOTE_REQUIRED'; end if;
 if length(t)>1000 then raise exception 'NOTE_TOO_LONG'; end if;
 perform marketplace_event(p_order,'note',p_actor,t,false,'{}');
end $$;

commit;
