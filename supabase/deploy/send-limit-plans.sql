-- Daily and monthly send limits per plan. Paste into the Supabase SQL Editor. Safe to re-run; needs send-limits.sql applied first.
-- Same content as supabase/migrations/20261223100000_send_limit_plans.sql.
-- Send limit plans: a daily cap next to the monthly one, and the starting amounts for the three plans.
--   level 1 = Standard (everyone who can send), 2 = Plus, 3 = Max. Plans are not sold yet, so only Standard applies.
-- Existing rows are kept as Office set them. Change amounts later on the Office "Send limits" page.
begin;
-- Fail fast instead of queueing behind a long-running transaction.
-- If this errors with a lock timeout, nothing was changed: run it again a minute later.
set local lock_timeout = '5s';

alter table send_limits add column if not exists daily_amount numeric(14, 2) check (daily_amount is null or daily_amount > 0);

insert into send_limits (level, currency, daily_amount, monthly_amount) values
  (1, 'RUB', 20000, 50000),
  (2, 'RUB', 100000, 300000),
  (3, 'RUB', 500000, 2000000)
on conflict (level) do nothing;

commit;
