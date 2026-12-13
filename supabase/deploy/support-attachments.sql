-- Photos on support requests. Paste into the Supabase SQL Editor. Safe to re-run; needs support-requests.sql first.
begin;
set local lock_timeout = '5s';

-- A private bucket: the API uploads with the service role and hands out short-lived signed links.
insert into storage.buckets (id, name, public) values ('support-attachments', 'support-attachments', false)
  on conflict (id) do nothing;

-- One row per photo. It is uploaded first (message_id empty), then attached to the message that is sent with it.
create table if not exists support_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  request_id uuid references support_requests(id) on delete cascade,
  message_id bigint references support_messages(id) on delete cascade,
  path text not null unique,
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  bytes integer not null check (bytes between 1 and 8388608),
  created_at timestamptz not null default now()
);
create index if not exists support_attachments_message_idx on support_attachments (message_id) where message_id is not null;
create index if not exists support_attachments_request_idx on support_attachments (request_id);
create index if not exists support_attachments_orphan_idx on support_attachments (created_at) where message_id is null;

-- Service role only, like the rest of support.
alter table support_attachments enable row level security;
commit;
