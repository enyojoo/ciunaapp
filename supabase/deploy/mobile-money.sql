-- Mobile money payouts, switched on per currency in Office (Rates, edit a currency). Off everywhere by default.
-- Safe to re-run.
begin;
set local lock_timeout = '5s';
alter table if exists currencies add column if not exists mobile_money_payouts boolean not null default false;
commit;
