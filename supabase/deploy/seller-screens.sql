-- Seller screens (Home "Needs you" thresholds). Paste into the Supabase SQL Editor. Safe to re-run; needs seller-portal-all.sql applied first
-- (it creates marketplace_settings). The thresholds match supabase/migrations/20261017130000_seller_screens.sql; the tables below have no migration yet.
begin;
set local lock_timeout = '5s';
insert into marketplace_settings (key, value) values
  ('low_stock_threshold', '5'),
  ('document_expiry_warning_days', '30')
on conflict (key) do nothing;
commit;

-- Saved replies for order messages, "require two-step for staff", and the emailed code that guards payout method changes.
-- All three are optional for the API: until this has run, the related controls stay hidden or off.
-- Server only (the API uses the service role): row level security on, no policies.
do $$
declare t text;
begin
  if to_regclass('public.merchants') is null then
    raise notice 'merchants is missing; run seller-portal-all.sql first';
    return;
  end if;

  create table if not exists public.merchant_saved_replies (
    id uuid primary key default gen_random_uuid(),
    merchant_id uuid not null references public.merchants(id) on delete cascade,
    title text not null check (char_length(title) between 1 and 60),
    bodies jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
  );
  create index if not exists merchant_saved_replies_merchant_idx on public.merchant_saved_replies (merchant_id, created_at);

  create table if not exists public.merchant_security (
    merchant_id uuid primary key references public.merchants(id) on delete cascade,
    require_two_step boolean not null default false,
    updated_by uuid,
    updated_at timestamptz not null default now()
  );

  create table if not exists public.merchant_confirm_codes (
    merchant_id uuid not null references public.merchants(id) on delete cascade,
    user_id uuid not null,
    purpose text not null,
    code_hash text not null,
    attempts integer not null default 0,
    expires_at timestamptz not null,
    created_at timestamptz not null default now(),
    primary key (merchant_id, user_id, purpose)
  );

  foreach t in array array['merchant_saved_replies', 'merchant_security', 'merchant_confirm_codes'] loop
    execute format('alter table public.%I enable row level security', t);
    if exists (select 1 from pg_roles where rolname = 'anon') then execute format('revoke all on public.%I from anon', t); end if;
    if exists (select 1 from pg_roles where rolname = 'authenticated') then execute format('revoke all on public.%I from authenticated', t); end if;
    if exists (select 1 from pg_roles where rolname = 'service_role') then execute format('grant all on public.%I to service_role', t); end if;
  end loop;
end $$;
