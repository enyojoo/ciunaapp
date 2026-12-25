-- Puts Move and Home in Office > Hub Services, shown on Home as "Soon". Office can then edit, open or hide them.
-- Safe to re-run: rows that exist are left as Office set them. Needs service-line-soon.sql first.
do $$
begin
  if to_regclass('public.hub_service_lines') is null then
    return;
  end if;
  insert into public.hub_service_lines (slug, title, short_description, sort_order, is_enabled, coming_soon, grid_kind)
  select v.slug, v.title, v.sub, coalesce((select max(sort_order) from public.hub_service_lines), 0) + v.n, false, true, 'hub_category'
  from (values ('move', 'Move', 'Rides and relocation', 1), ('home', 'Home', 'Renting, utilities', 2)) as v(slug, title, sub, n)
  where not exists (select 1 from public.hub_service_lines h where h.slug = v.slug);
  update public.hub_service_lines set short_description = 'Renting, utilities' where slug = 'home' and short_description = 'Housing, utilities';
end $$;
