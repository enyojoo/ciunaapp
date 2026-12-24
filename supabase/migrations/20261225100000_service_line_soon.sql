-- Lets Office show a service line on Home as "Soon" before it opens. Safe to re-run.
do $$
begin
  if to_regclass('public.hub_service_lines') is null then
    return;
  end if;
  alter table public.hub_service_lines add column if not exists coming_soon boolean not null default false;
  -- The two lines the app has been showing as "Soon" keep doing so.
  update public.hub_service_lines set coming_soon = true where slug in ('move', 'home') and not is_enabled and not coming_soon;
end $$;
