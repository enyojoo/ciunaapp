-- Delivery requests on by default for every store (a store with no zones and no pickup point showed buyers no way to choose how to get an order).
-- Same content as supabase/migrations/20261127100000_delivery_requests_default_on.sql. Needs pickup-and-delivery-requests.sql first. Paste into the Supabase SQL Editor.
-- Delivery requests are on by default. A store with no delivery zones and no pickup point otherwise showed buyers no way to choose
-- how to get an order. Sellers can still switch it off (Seller, Delivery and pickup) and Office can per merchant.
begin;
set local lock_timeout = '5s';
alter table hub_vendors alter column delivery_requests_enabled set default true;
-- The column was added one release ago, off for everyone, so every false today is that default and not a seller's choice.
update hub_vendors set delivery_requests_enabled = true where delivery_requests_enabled = false;
commit;
