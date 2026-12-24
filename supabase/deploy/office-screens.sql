-- Office screens: internal notes, review claims, payout and transfer holds, staff last-active. Paste into the Supabase SQL Editor.
-- Additive and safe to re-run; needs nothing else to run first (parts whose table is missing are skipped, so run it
-- after seller-portal-all.sql). All new tables are service-role only (RLS on, no policies): customers and sellers can
-- never read an internal note.
begin;
set local lock_timeout = '5s';

-- Internal notes staff keep on a customer's verification, a transfer or a payout. Append-only.
create table if not exists office_notes (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('kyc', 'transaction', 'payout')),
  entity_id text not null check (char_length(entity_id) between 1 and 80),
  body text not null check (char_length(body) between 1 and 2000),
  author_id uuid not null,
  created_at timestamptz not null default now()
);
create index if not exists office_notes_entity_idx on office_notes (entity_type, entity_id, created_at);
alter table office_notes enable row level security;
revoke all on table office_notes from public, anon, authenticated;
grant all on table office_notes to service_role;

-- Who is working a review. The primary key makes a claim atomic: the second claimer's insert fails.
create table if not exists office_claims (
  entity_type text not null check (entity_type in ('kyc')),
  entity_id text not null,
  admin_id uuid not null,
  claimed_at timestamptz not null default now(),
  primary key (entity_type, entity_id)
);
alter table office_claims enable row level security;
revoke all on table office_claims from public, anon, authenticated;
grant all on table office_claims to service_role;

-- Payout holds. A held payout cannot be approved or marked paid until someone releases it with a note.
create table if not exists office_payout_holds (
  id uuid primary key default gen_random_uuid(),
  payout_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  held_by uuid not null,
  held_at timestamptz not null default now(),
  release_note text check (release_note is null or char_length(release_note) between 3 and 1000),
  released_by uuid,
  released_at timestamptz,
  check (released_at is null or release_note is not null)
);
create unique index if not exists office_payout_holds_open_idx on office_payout_holds (payout_id) where released_at is null;
alter table office_payout_holds enable row level security;
revoke all on table office_payout_holds from public, anon, authenticated;
grant all on table office_payout_holds to service_role;

-- Locks the payout row, so a hold cannot slip in while payout_decide is approving or paying it.
create or replace function office_payout_hold(p_payout uuid, p_admin uuid, p_note text, p_release boolean default false)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s text; n text := trim(coalesce(p_note, ''));
begin
  select status into s from payouts where id = p_payout for update;
  if not found then raise exception 'PAYOUT_NOT_FOUND'; end if;
  if length(n) < 3 then raise exception 'REASON_REQUIRED'; end if;
  if p_release then
    update office_payout_holds set release_note = n, released_by = p_admin, released_at = now()
      where payout_id = p_payout and released_at is null;
    if not found then raise exception 'INVALID_TRANSITION'; end if;
  else
    if s not in ('requested', 'approved') then raise exception 'INVALID_TRANSITION'; end if;
    if exists (select 1 from office_payout_holds where payout_id = p_payout and released_at is null) then raise exception 'INVALID_TRANSITION'; end if;
    insert into office_payout_holds (payout_id, reason, held_by) values (p_payout, n, p_admin);
  end if;
end $$;
revoke all on function office_payout_hold(uuid, uuid, text, boolean) from public, anon, authenticated;
grant execute on function office_payout_hold(uuid, uuid, text, boolean) to service_role;

create or replace function trg_payout_office_hold() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status in ('approved', 'paid') and new.status is distinct from old.status
     and exists (select 1 from office_payout_holds where payout_id = new.id and released_at is null) then
    raise exception 'PAYOUT_ON_HOLD';
  end if;
  return new;
end $$;

-- Transfer holds. A held transfer cannot become completed until someone releases it with a note.
-- transaction_id is the public reference (transactions.transaction_id).
create table if not exists office_transfer_holds (
  id uuid primary key default gen_random_uuid(),
  transaction_id text not null check (char_length(transaction_id) between 1 and 80),
  reason text not null check (char_length(reason) between 3 and 1000),
  held_by uuid not null,
  held_at timestamptz not null default now(),
  release_note text check (release_note is null or char_length(release_note) between 3 and 1000),
  released_by uuid,
  released_at timestamptz,
  check (released_at is null or release_note is not null)
);
create unique index if not exists office_transfer_holds_open_idx on office_transfer_holds (transaction_id) where released_at is null;
alter table office_transfer_holds enable row level security;
revoke all on table office_transfer_holds from public, anon, authenticated;
grant all on table office_transfer_holds to service_role;

-- Locks the transfer row, so a hold cannot slip in while it is being completed.
create or replace function office_transfer_hold(p_transaction text, p_admin uuid, p_note text, p_release boolean default false)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare s text; n text := trim(coalesce(p_note, ''));
begin
  select status::text into s from transactions where transaction_id = p_transaction for update;
  if not found then raise exception 'TRANSFER_NOT_FOUND'; end if;
  if length(n) < 3 then raise exception 'REASON_REQUIRED'; end if;
  if p_release then
    update office_transfer_holds set release_note = n, released_by = p_admin, released_at = now()
      where transaction_id = p_transaction and released_at is null;
    if not found then raise exception 'INVALID_TRANSITION'; end if;
  else
    if s not in ('pending', 'processing') then raise exception 'INVALID_TRANSITION'; end if;
    if exists (select 1 from office_transfer_holds where transaction_id = p_transaction and released_at is null) then raise exception 'INVALID_TRANSITION'; end if;
    insert into office_transfer_holds (transaction_id, reason, held_by) values (p_transaction, n, p_admin);
  end if;
end $$;
revoke all on function office_transfer_hold(text, uuid, text, boolean) from public, anon, authenticated;
grant execute on function office_transfer_hold(text, uuid, text, boolean) to service_role;

-- This never raises. A payment confirmation or webhook that marks a held transfer completed still saves everything else
-- it carries; only the status stays at processing (money received, waiting for Office) until the hold is released.
create or replace function trg_transaction_office_hold() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status::text = 'completed' and old.status::text is distinct from 'completed'
     and exists (select 1 from office_transfer_holds where transaction_id = new.transaction_id and released_at is null) then
    if old.status::text = 'pending' then new.status := 'processing'; else new.status := old.status; end if;
    -- Written this way because not every database has transactions.completed_at.
    new := jsonb_populate_record(new, jsonb_build_object('completed_at', to_jsonb(old)->'completed_at'));
  end if;
  return new;
end $$;

do $$
begin
  if to_regclass('public.transactions') is not null then
    drop trigger if exists transactions_office_hold on transactions;
    create trigger transactions_office_hold before update of status on transactions for each row execute function trg_transaction_office_hold();
  end if;
  if to_regclass('public.payouts') is not null then
    drop trigger if exists payouts_office_hold on payouts;
    create trigger payouts_office_hold before update of status on payouts for each row execute function trg_payout_office_hold();
  end if;
  -- When each staff member last had Office open.
  if to_regclass('public.admin_users') is not null then
    alter table admin_users add column if not exists last_active_at timestamptz;
  end if;
end $$;

commit;
