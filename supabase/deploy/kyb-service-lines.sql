-- Food and Mart verification requirements. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224130000_kyb_service_lines.sql.
-- Extra verification requirements for Food or Mart stores, added on top of the country/tier profile.
-- A rule applies only to stores created after it was switched on and never approved, so no existing merchant is blocked.
-- The example below is switched off: Office decides what to require and turns it on.
begin;
set local lock_timeout = '5s';

create table if not exists kyb_line_requirements (
  id uuid primary key default gen_random_uuid(),
  country text not null check (country = '*' or country ~ '^[A-Z]{2}$'),
  service_line text not null check (service_line in ('food', 'mart')),
  tier smallint not null check (tier in (1, 2)),
  requirements jsonb not null default '{"fields":[],"documents":[]}',
  active boolean not null default false,
  applies_from timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (country, service_line, tier)
);
alter table kyb_line_requirements enable row level security;
revoke all on table kyb_line_requirements from public, anon, authenticated;
grant all on table kyb_line_requirements to service_role;

insert into kyb_line_requirements (country, service_line, tier, requirements, active) values
  ('*', 'food', 1, '{"fields":[],"documents":[{"kind":"food_safety_certificate","label":"Food safety certificate","required":true,"expires":true}]}', false),
  ('*', 'food', 2, '{"fields":[],"documents":[{"kind":"food_safety_certificate","label":"Food safety certificate","required":true,"expires":true}]}', false)
on conflict (country, service_line, tier) do nothing;

commit;
