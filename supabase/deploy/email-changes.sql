-- Customer email change. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224170000_email_changes.sql.
-- Customer email change. Supabase confirms the new address; this keeps the request for Office and copies the
-- confirmed email to the profile. Safe to re-run.
begin;
set local lock_timeout = '5s';

create table if not exists email_changes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  old_email text not null,
  new_email text not null,
  status text not null default 'requested' check (status in ('requested', 'confirmed', 'replaced')),
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz
);
create index if not exists email_changes_user on email_changes (user_id, requested_at desc);
alter table email_changes enable row level security;
revoke all on table email_changes from public, anon, authenticated;
grant all on table email_changes to service_role;

-- When the sign-in email changes (only after the customer confirmed it), the profile follows.
create or replace function sync_confirmed_email() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.email is distinct from old.email and new.email is not null then
    begin
      update users set email = new.email, updated_at = now() where id = new.id and email is distinct from new.email and deleted_at is null;
      update email_changes set status = 'confirmed', confirmed_at = now() where user_id = new.id and status = 'requested' and lower(new_email) = lower(new.email);
    exception when others then
      -- never block the sign-in system; the API copies the email on the next visit
      raise warning 'sync_confirmed_email failed: %', sqlerrm;
    end;
  end if;
  return new;
end $$;
revoke all on function sync_confirmed_email() from public, anon, authenticated;

do $$
begin
  if to_regclass('auth.users') is null then return; end if;
  drop trigger if exists ciuna_sync_confirmed_email on auth.users;
  create trigger ciuna_sync_confirmed_email after update of email on auth.users for each row execute function public.sync_confirmed_email();
end $$;

commit;
