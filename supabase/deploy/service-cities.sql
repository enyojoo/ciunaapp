-- Where a store arranges delivery requests, and where an expert meets in person.
-- Checkout shows "This store arranges delivery in <cities>" above the delivery request address,
-- and "Meets in <city>" on in-person appointments. Empty means nothing is shown. Safe to re-run.
alter table hub_vendors add column if not exists delivery_request_cities text[] not null default '{}';
alter table expert_profiles add column if not exists city text;
