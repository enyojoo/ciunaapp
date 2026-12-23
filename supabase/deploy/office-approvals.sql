-- Optional second approval for money settings. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224120000_office_approvals.sql.
-- Optional second approval (maker-checker) for rates, fees, limits and receiving bank details.
-- Off until a super admin switches it on (marketplace_settings key 'maker_checker'); nothing is seeded.
begin;
set local lock_timeout = '5s';

create table if not exists office_change_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null,
  permission text not null,
  payload jsonb not null,
  summary text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  requested_by uuid not null,
  requested_at timestamptz not null default now(),
  decided_by uuid,
  decided_at timestamptz,
  decision_reason text,
  check (status <> 'approved' or decided_by is distinct from requested_by)
);
create index if not exists office_change_requests_queue on office_change_requests (status, requested_at);
alter table office_change_requests enable row level security;
revoke all on table office_change_requests from public, anon, authenticated;
grant all on table office_change_requests to service_role;

commit;
