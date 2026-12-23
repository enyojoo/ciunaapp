-- Saved delivery addresses. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224160000_saved_addresses.sql.
-- Saved delivery addresses: a name, the person receiving, a note and a default. Safe to re-run.
begin;
set local lock_timeout = '5s';

alter table delivery_addresses
  add column if not exists city text,
  add column if not exists district text,
  add column if not exists label text,
  add column if not exists recipient_name text,
  add column if not exists note text,
  add column if not exists is_default boolean not null default false,
  -- set instead of deleting when an old transfer still points at the address
  add column if not exists archived_at timestamptz;
create index if not exists delivery_addresses_user on delivery_addresses (user_id, created_at desc);

-- Account removal also clears saved addresses (and email change history, where that table exists).
do $outer$
begin
  if to_regclass('public.account_deletions') is null then return; end if;
  execute $f$
    create or replace function account_purge_due(p_limit int default 20) returns setof uuid
    language plpgsql security definer set search_path = public as $body$
    declare r record; t text;
    begin
      for r in select user_id from account_deletions where status = 'requested' and purge_after <= now() order by purge_after limit p_limit for update skip locked loop
        foreach t in array array['recipients', 'favorites', 'push_tokens', 'email_changes'] loop
          if to_regclass('public.' || t) is not null then execute format('delete from %I where user_id = $1', t) using r.user_id; end if;
        end loop;
        begin
          delete from delivery_addresses where user_id = r.user_id;
        exception when foreign_key_violation then
          update delivery_addresses set address_line = 'Deleted', phone = '', city = null, district = null, label = null, recipient_name = null, note = null, archived_at = now() where user_id = r.user_id;
        end;
        update users set email = 'deleted+' || r.user_id || '@deleted.invalid', first_name = 'Deleted', last_name = 'user', phone = null, avatar_url = null, deleted_at = coalesce(deleted_at, now()) where id = r.user_id;
        update account_deletions set status = 'completed', completed_at = now() where user_id = r.user_id;
        return next r.user_id;
      end loop;
    end $body$
  $f$;
end $outer$;

commit;
