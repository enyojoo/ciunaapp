-- Unfinished product edits, kept on the server so a seller can continue on any device. Safe to re-run. Needs seller-portal-all.sql.
-- A draft is only the editor's form: saving one changes nothing customers see and sends nothing to review.
--   id: the product's id when editing a product, a random id for one that has not been created yet (product_id is null).
begin;
set local lock_timeout = '5s';
create table if not exists product_drafts (
  merchant_id uuid not null references merchants(id) on delete cascade,
  id uuid not null,
  product_id uuid references hub_products(id) on delete cascade,
  base jsonb not null default '{}'::jsonb,
  form jsonb not null,
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (merchant_id, id)
);
-- Only the API (service role) reads and writes drafts.
alter table product_drafts enable row level security;
commit;
