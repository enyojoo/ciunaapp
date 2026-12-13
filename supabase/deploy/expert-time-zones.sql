-- Experts default to Moscow time (GMT+3) instead of UTC, and the demo experts are set to it now.
-- Real experts keep whatever zone they have: change one with
--   update expert_profiles set time_zone = 'Europe/Moscow' where slug = '<slug>';
-- Safe to re-run.
alter table expert_profiles alter column time_zone set default 'Europe/Moscow';
update expert_profiles set time_zone = 'Europe/Moscow' where slug like 'demo-%' and time_zone = 'UTC';
