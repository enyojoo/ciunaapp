-- Removes the old Ciuna Hub purchases (made before the marketplace: "1 item from Ciuna", VPN, Gamma and similar).
-- They are rows in `transactions` with transaction_source = 'hub' that have NO marketplace order behind them.
-- Food, Mart and Experts orders have a marketplace_orders row, so they are NOT touched.
-- Their gateway payments and transfer events are removed with them (on delete cascade); Bitbanker payment rows keep
-- their history with the link cleared (on delete set null).
--
-- Run STEP 1 first and check the count and list. Then run STEP 2.

-- STEP 1: what would be deleted (changes nothing)
select t.transaction_id, t.user_id, t.status, t.total_amount, t.send_currency, t.created_at, t.hub_snapshot->>'productTitle' as product
from transactions t
where t.transaction_source = 'hub'
  and not exists (select 1 from marketplace_orders o where o.transaction_id = t.id)
order by t.created_at desc;

-- STEP 2: delete them (one transaction: all or nothing)
begin;
delete from transactions t
where t.transaction_source = 'hub'
  and not exists (select 1 from marketplace_orders o where o.transaction_id = t.id);
-- Expect the same number of rows as STEP 1. If it looks wrong, run `rollback;` instead of `commit;`.
commit;

-- Check: returns 0
select count(*) from transactions t
where t.transaction_source = 'hub'
  and not exists (select 1 from marketplace_orders o where o.transaction_id = t.id);
