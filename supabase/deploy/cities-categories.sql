-- Office-managed cities and categories. Paste into the Supabase SQL Editor.
-- Same content as supabase/migrations/20261224190000_cities_categories.sql.
-- Office-managed cities and categories, seeded with the lists built into the apps. Safe to re-run (later edits are kept).
begin;
set local lock_timeout = '5s';

create table if not exists platform_cities (
  id uuid primary key default gen_random_uuid(),
  name_en text not null check (length(trim(name_en)) between 2 and 60),
  name_ru text not null check (length(trim(name_ru)) between 2 and 60),
  active boolean not null default true,
  popular boolean not null default false,
  sort integer not null default 0,
  updated_at timestamptz not null default now()
);
create unique index if not exists platform_cities_name on platform_cities (lower(name_en));

create table if not exists platform_categories (
  scope text not null check (scope in ('food_menu', 'mart_menu', 'food_main', 'mart_main', 'expert_main')),
  id text not null check (length(id) between 1 and 40),
  names jsonb not null default '{}',
  active boolean not null default true,
  sort integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (scope, id)
);

alter table platform_cities enable row level security;
alter table platform_categories enable row level security;
revoke all on table platform_cities, platform_categories from public, anon, authenticated;
grant all on table platform_cities, platform_categories to service_role;

-- The fixed lists on these columns would refuse a category Office adds; the API validates against the table instead.
do $$
declare c record;
begin
  for c in select con.conname, con.conrelid::regclass as tbl from pg_constraint con
    join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any (con.conkey)
    where con.contype = 'c' and a.attname = 'main_category'
      and con.conrelid in (to_regclass('public.hub_products'), to_regclass('public.expert_profiles'))
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;

insert into platform_cities (name_en, name_ru, popular, sort)
select * from (values
  ('Moscow', 'Москва', true, 0),
  ('Saint Petersburg', 'Санкт-Петербург', true, 1),
  ('Kazan', 'Казань', true, 2),
  ('Novosibirsk', 'Новосибирск', true, 3),
  ('Yekaterinburg', 'Екатеринбург', true, 4),
  ('Nizhny Novgorod', 'Нижний Новгород', true, 5),
  ('Sochi', 'Сочи', true, 6),
  ('Krasnodar', 'Краснодар', true, 7),
  ('Kaliningrad', 'Калининград', true, 8),
  ('Vladivostok', 'Владивосток', true, 9),
  ('Samara', 'Самара', false, 10),
  ('Rostov-on-Don', 'Ростов-на-Дону', false, 11),
  ('Voronezh', 'Воронеж', false, 12),
  ('Volgograd', 'Волгоград', false, 13),
  ('Ufa', 'Уфа', false, 14),
  ('Perm', 'Пермь', false, 15),
  ('Krasnoyarsk', 'Красноярск', false, 16),
  ('Tomsk', 'Томск', false, 17),
  ('Irkutsk', 'Иркутск', false, 18),
  ('Tyumen', 'Тюмень', false, 19),
  ('Chelyabinsk', 'Челябинск', false, 20),
  ('Omsk', 'Омск', false, 21),
  ('Saratov', 'Саратов', false, 22),
  ('Belgorod', 'Белгород', false, 23),
  ('Kursk', 'Курск', false, 24),
  ('Tula', 'Тула', false, 25),
  ('Yaroslavl', 'Ярославль', false, 26),
  ('Ryazan', 'Рязань', false, 27),
  ('Smolensk', 'Смоленск', false, 28),
  ('Tver', 'Тверь', false, 29),
  ('Kaluga', 'Калуга', false, 30),
  ('Stavropol', 'Ставрополь', false, 31),
  ('Pyatigorsk', 'Пятигорск', false, 32),
  ('Astrakhan', 'Астрахань', false, 33),
  ('Penza', 'Пенза', false, 34),
  ('Lipetsk', 'Липецк', false, 35),
  ('Ulyanovsk', 'Ульяновск', false, 36),
  ('Orenburg', 'Оренбург', false, 37),
  ('Barnaul', 'Барнаул', false, 38),
  ('Khabarovsk', 'Хабаровск', false, 39),
  ('Ivanovo', 'Иваново', false, 40),
  ('Izhevsk', 'Ижевск', false, 41),
  ('Vladimir', 'Владимир', false, 42),
  ('Cheboksary', 'Чебоксары', false, 43),
  ('Arkhangelsk', 'Архангельск', false, 44),
  ('Kemerovo', 'Кемерово', false, 45),
  ('Makhachkala', 'Махачкала', false, 46)
) as v(name_en, name_ru, popular, sort)
-- only on the first run, so a city Office renamed is not added back
where not exists (select 1 from platform_cities);

insert into platform_categories (scope, id, names, sort) values
  ('food_menu', 'Meals', '{"en":"Meals"}', 0),
  ('food_menu', 'Snacks', '{"en":"Snacks"}', 1),
  ('food_menu', 'Drinks', '{"en":"Drinks"}', 2),
  ('food_menu', 'Other', '{"en":"Other"}', 3),
  ('mart_menu', 'Groceries', '{"en":"Groceries"}', 0),
  ('mart_menu', 'Household', '{"en":"Household"}', 1),
  ('mart_menu', 'Electronics', '{"en":"Electronics"}', 2),
  ('mart_menu', 'Other', '{"en":"Other"}', 3),
  ('food_main', 'mains', '{"en":"Mains"}', 0),
  ('food_main', 'soups', '{"en":"Soups and stews"}', 1),
  ('food_main', 'grill', '{"en":"Grill"}', 2),
  ('food_main', 'snacks', '{"en":"Snacks and pastries"}', 3),
  ('food_main', 'breakfast', '{"en":"Breakfast"}', 4),
  ('food_main', 'drinks', '{"en":"Drinks"}', 5),
  ('mart_main', 'staples', '{"en":"Pantry staples"}', 0),
  ('mart_main', 'sauces', '{"en":"Sauces and spices"}', 1),
  ('mart_main', 'snacks', '{"en":"Snacks and sweets"}', 2),
  ('mart_main', 'drinks', '{"en":"Drinks"}', 3),
  ('mart_main', 'fresh', '{"en":"Fresh and frozen"}', 4),
  ('mart_main', 'digital', '{"en":"Digital services"}', 5),
  ('mart_main', 'other', '{"en":"Other"}', 6),
  ('expert_main', 'documents', '{"en":"Documents and visas"}', 0),
  ('expert_main', 'translation', '{"en":"Translation"}', 1),
  ('expert_main', 'education', '{"en":"Education"}', 2),
  ('expert_main', 'work', '{"en":"Work and business"}', 3),
  ('expert_main', 'housing', '{"en":"Housing"}', 4),
  ('expert_main', 'health', '{"en":"Health"}', 5),
  ('expert_main', 'beauty', '{"en":"Hair and beauty"}', 6),
  ('expert_main', 'errands', '{"en":"Errands"}', 7)
on conflict (scope, id) do nothing;

commit;
