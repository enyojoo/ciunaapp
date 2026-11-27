-- Bitbanker's SBP limits are per phone number. This is the phone as its last ten digits (spaces, plus and dashes removed),
-- kept by the database, so the API can find every Ciuna account that shares a phone and add their usage together.
begin;
set local lock_timeout = '5s';
alter table users add column if not exists phone_digits text
  generated always as (right(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), 10)) stored;
create index if not exists users_phone_digits_idx on users (phone_digits) where length(phone_digits) = 10;
commit;
