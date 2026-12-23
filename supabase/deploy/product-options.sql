-- Product options (size, extras). Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224180000_product_options.sql.
-- Product options (size, extras). The picks are priced by the API and kept on the order line.
-- Needs pickup-and-delivery-requests.sql (it replaces marketplace_create_order). Safe to re-run.
begin;
set local lock_timeout = '5s';

alter table hub_products add column if not exists options jsonb not null default '[]';
alter table hub_cart_items
  add column if not exists options jsonb not null default '[]',
  add column if not exists options_key text not null default '';

-- One cart line per product and combination of options (was one per product).
do $$
declare c record;
begin
  for c in select con.conname, con.conrelid::regclass as tbl from pg_constraint con
    where con.contype = 'u' and con.conrelid in ('public.hub_cart_items'::regclass, to_regclass('public.hub_order_items'))
      and (select array_agg(a.attname::text order by a.attname) from pg_attribute a where a.attrelid = con.conrelid and a.attnum = any (con.conkey))
          in (array['cart_id', 'hub_product_id'], array['hub_product_id', 'transaction_id'])
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;
create unique index if not exists hub_cart_items_line on hub_cart_items (cart_id, hub_product_id, options_key);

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
 if (select coalesce(jsonb_agg(jsonb_build_object('id',hub_product_id,'quantity',quantity) || case when options_key<>'' then jsonb_build_object('options',options_key) else '{}'::jsonb end order by hub_product_id, options_key collate "C"),'[]') from hub_cart_items where cart_id=cid) <> pay->'cartItems' then raise exception 'CART_CHANGED'; end if;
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
 -- The same product can be on several lines with different options: stock has to cover them together.
 if pr.stock_quantity is not null and pr.stock_quantity-held < (select sum((l->>'quantity')::integer) from jsonb_array_elements(snap->'lines') l where l->>'productId'=item->>'productId') then raise exception 'OUT_OF_STOCK'; end if;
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

commit;
