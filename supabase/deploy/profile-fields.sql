-- Seller profile extras. Safe to re-run. Needs seller-portal-all.sql.
--   merchants.name_translations: the store or expert name per language. Mirrored into the translations of the customer-facing row.
--   merchants.cuisine: what a Food store cooks ("Nigerian, grill"), mirrored to hub_vendors.cuisine.
--   merchants.intro_video_url: a link to an expert's intro video, mirrored to expert_profiles.intro_video_url.
begin;
set local lock_timeout = '5s';
alter table merchants add column if not exists name_translations jsonb not null default '{}'::jsonb;
alter table merchants add column if not exists cuisine text;
alter table merchants add column if not exists intro_video_url text;
alter table hub_vendors add column if not exists cuisine text;
alter table expert_profiles add column if not exists intro_video_url text;
commit;
