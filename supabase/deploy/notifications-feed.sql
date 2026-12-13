-- Notifications feed: every push the customer is sent is also kept here, so the Inbox can show it
-- (even when push is off or it was sent in quiet hours). Service role only; the API is the only reader and writer.
-- Safe to re-run.
begin;
set local lock_timeout = '5s';
create table if not exists notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references users(id) on delete cascade,
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
alter table notifications enable row level security;
revoke all on table notifications from public, anon, authenticated;
grant all on table notifications to service_role;
grant usage, select on sequence notifications_id_seq to service_role;
commit;
