-- "Where you serve" and the expert headline, edited in Seller.
--   merchants.service_cities: the cities a store delivers to (or an expert meets in). Stores must list at least one before they
--     submit for review. Mirrored to the customer-facing rows: checkout shows "This store arranges delivery in <cities>" and
--     an in-person appointment shows "Meets in <city>" (the first city).
--   merchants.headline: one line under an expert's name ("Immigration lawyer, 12 years"), mirrored to expert_profiles.headline.
-- It also adds the two customer-facing columns from service-cities.sql, so you can skip that file. Safe to re-run.
begin;
set local lock_timeout = '5s';
alter table merchants add column if not exists service_cities text[] not null default '{}';
alter table merchants add column if not exists headline text;
alter table hub_vendors add column if not exists delivery_request_cities text[] not null default '{}';
alter table expert_profiles add column if not exists city text;
commit;
