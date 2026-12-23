-- Office roles (support, ops, finance, compliance, admin, super_admin). Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224140000_office_roles.sql.
-- Office roles: the database accepts exactly the roles the API knows (api/lib/admin-roles.ts).
-- admin_users comes from the baseline schema, so it may carry an older CHECK on role under any name.
-- Existing rows are not changed and cannot make this fail. Safe to re-run.
begin;
set local lock_timeout = '5s';

do $$
declare
  c record;
  col record;
  v text;
  roles constant text[] := array['support', 'ops', 'finance', 'compliance', 'admin', 'super_admin'];
begin
  if to_regclass('public.admin_users') is null then return; end if;
  select a.attnum, t.oid as type_oid, t.typtype into col
    from pg_attribute a join pg_type t on t.oid = a.atttypid
    where a.attrelid = 'public.admin_users'::regclass and a.attname = 'role' and not a.attisdropped;
  if not found then return; end if;

  for c in select conname from pg_constraint
    where conrelid = 'public.admin_users'::regclass and contype = 'c' and col.attnum = any (conkey)
  loop
    execute format('alter table public.admin_users drop constraint %I', c.conname);
  end loop;

  -- If role is an enum type, add the missing values to it.
  if col.typtype = 'e' then
    foreach v in array roles loop
      execute format('alter type %s add value if not exists %L', col.type_oid::regtype, v);
    end loop;
  end if;

  -- NOT VALID: rows already there are left alone; every new or changed row is checked.
  execute format('alter table public.admin_users add constraint admin_users_role_check check (role::text = any (%L::text[])) not valid', roles);
  if not exists (select 1 from public.admin_users where not (role::text = any (roles))) then
    alter table public.admin_users validate constraint admin_users_role_check;
  end if;
end $$;

commit;
