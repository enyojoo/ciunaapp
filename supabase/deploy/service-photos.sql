-- A photo on each expert service: shown on its card, its page and the booking. Safe to re-run.
-- Until this runs, a service shows the built-in picture, and saving one with a photo says photos are not ready.
begin;
set local lock_timeout = '5s';

alter table expert_services add column if not exists image_url text;

commit;

-- Check: runs without an error.
select count(*) as services, count(image_url) as with_photo from expert_services;
