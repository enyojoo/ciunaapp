-- YooKassa refund cancellation reasons. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224210000_yookassa_refunds.sql.
-- Why YooKassa cancelled a refund, for Office. Needs office-order-actions.sql. Safe to re-run.
begin;
set local lock_timeout = '5s';

alter table marketplace_refunds
  add column if not exists provider_cancel_party text,
  add column if not exists provider_cancel_reason text;
create index if not exists marketplace_refunds_provider on marketplace_refunds (provider_refund_id) where provider_refund_id is not null;

commit;
