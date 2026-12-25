-- Office controls: compliance alerts and rules, second identity reviewer, market rates, payment references, countries for
-- service lines, payment methods and staff, and the authenticator rule for Office reads. Paste into the Supabase SQL Editor.
-- Additive and safe to re-run; parts whose table is missing are skipped. New tables are service-role only.
begin;
set local lock_timeout = '5s';

-- Rules that raise alerts on Send transfers. Compliance edits them in Office.
create table if not exists compliance_rules (
  key text primary key check (key in ('large_transfer', 'velocity', 'new_account', 'shared_recipient')),
  enabled boolean not null default true,
  params jsonb not null default '{}'::jsonb,
  updated_by uuid,
  updated_at timestamptz not null default now()
);
insert into compliance_rules (key, params) values
  ('large_transfer', '{"amount": 15000, "currency": "RUB"}'),
  ('velocity', '{"count": 5, "hours": 1}'),
  ('new_account', '{"amount": 10000, "currency": "RUB", "days": 7}'),
  ('shared_recipient', '{"count": 3, "days": 30}')
on conflict (key) do nothing;
alter table compliance_rules enable row level security;
revoke all on table compliance_rules from public, anon, authenticated;
grant all on table compliance_rules to service_role;

create sequence if not exists compliance_alert_ref_seq start 1001;
create table if not exists compliance_alerts (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default 'AL-' || nextval('compliance_alert_ref_seq'),
  rule_key text not null,
  user_id uuid not null,
  transaction_id text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'escalated', 'cleared')),
  escalated_by uuid,
  escalated_at timestamptz,
  escalation_note text,
  cleared_by uuid,
  cleared_at timestamptz,
  clear_note text,
  created_at timestamptz not null default now(),
  unique (rule_key, transaction_id),
  check (status <> 'cleared' or (cleared_by is not null and clear_note is not null)),
  check (status <> 'escalated' or (escalated_by is not null and escalation_note is not null))
);
create index if not exists compliance_alerts_status_idx on compliance_alerts (status, created_at desc);
create index if not exists compliance_alerts_user_idx on compliance_alerts (user_id, created_at desc);
alter table compliance_alerts enable row level security;
revoke all on table compliance_alerts from public, anon, authenticated;
revoke all on sequence compliance_alert_ref_seq from public, anon, authenticated;
grant all on table compliance_alerts to service_role;
grant usage on sequence compliance_alert_ref_seq to service_role;

-- Looks at recent Send transfers and raises what the rules ask for. Run by the minute job, never inside a payment, so a
-- fault here cannot stop a transfer. A person with an open alert for a rule gets no second one for the same rule, except
-- for single-transfer rules, where every transfer is its own question.
create or replace function compliance_scan(p_since interval default interval '2 hours')
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer := 0; c integer; r compliance_rules;
begin
  perform pg_advisory_xact_lock(hashtext('compliance_scan'));

  select * into r from compliance_rules where key = 'large_transfer' and enabled;
  if found then
    insert into compliance_alerts (rule_key, user_id, transaction_id, details)
    select r.key, t.user_id, t.transaction_id, jsonb_build_object('amount', t.send_amount, 'currency', t.send_currency, 'limit', (r.params->>'amount')::numeric)
    from transactions t
    where t.created_at > now() - p_since and t.transaction_source::text = 'send' and t.user_id is not null
      and t.status::text not in ('failed', 'cancelled') and t.send_currency = r.params->>'currency' and t.send_amount >= (r.params->>'amount')::numeric
    on conflict (rule_key, transaction_id) do nothing;
    get diagnostics c = row_count; n := n + c;
  end if;

  select * into r from compliance_rules where key = 'new_account' and enabled;
  if found then
    insert into compliance_alerts (rule_key, user_id, transaction_id, details)
    select r.key, t.user_id, t.transaction_id, jsonb_build_object('amount', t.send_amount, 'currency', t.send_currency, 'account_days', floor(extract(epoch from t.created_at - u.created_at) / 86400))
    from transactions t join users u on u.id = t.user_id
    where t.created_at > now() - p_since and t.transaction_source::text = 'send'
      and t.status::text not in ('failed', 'cancelled') and t.send_currency = r.params->>'currency' and t.send_amount >= (r.params->>'amount')::numeric
      and t.created_at < u.created_at + make_interval(days => (r.params->>'days')::int)
    on conflict (rule_key, transaction_id) do nothing;
    get diagnostics c = row_count; n := n + c;
  end if;

  select * into r from compliance_rules where key = 'velocity' and enabled;
  if found then
    insert into compliance_alerts (rule_key, user_id, transaction_id, details)
    select distinct on (x.user_id) r.key, x.user_id, x.transaction_id, jsonb_build_object('count', x.cnt, 'hours', (r.params->>'hours')::int)
    from (
      select t.user_id, t.transaction_id, t.created_at,
        count(*) over (partition by t.user_id order by t.created_at range between make_interval(hours => (r.params->>'hours')::int) preceding and current row) as cnt
      from transactions t
      where t.created_at > now() - p_since - make_interval(hours => (r.params->>'hours')::int) and t.transaction_source::text = 'send'
        and t.user_id is not null and t.status::text not in ('failed', 'cancelled')
    ) x
    where x.cnt >= (r.params->>'count')::int and x.created_at > now() - p_since
      and not exists (select 1 from compliance_alerts a where a.rule_key = r.key and a.user_id = x.user_id
        and (a.status <> 'cleared' or a.created_at > x.created_at - make_interval(hours => (r.params->>'hours')::int)))
    order by x.user_id, x.created_at desc
    on conflict (rule_key, transaction_id) do nothing;
    get diagnostics c = row_count; n := n + c;
  end if;

  select * into r from compliance_rules where key = 'shared_recipient' and enabled;
  if found then
    insert into compliance_alerts (rule_key, user_id, transaction_id, details)
    select distinct on (t.user_id) r.key, t.user_id, t.transaction_id, jsonb_build_object('customers', s.people, 'days', (r.params->>'days')::int)
    from transactions t
    join recipients p on p.id = t.recipient_id
    join lateral (
      select count(distinct t2.user_id) as people from transactions t2 join recipients p2 on p2.id = t2.recipient_id
      where regexp_replace(p2.account_number, '\s', '', 'g') = regexp_replace(p.account_number, '\s', '', 'g')
        and t2.created_at > now() - make_interval(days => (r.params->>'days')::int)
        and t2.transaction_source::text = 'send' and t2.status::text not in ('failed', 'cancelled')
    ) s on true
    where t.created_at > now() - p_since and t.transaction_source::text = 'send' and t.user_id is not null
      and t.status::text not in ('failed', 'cancelled') and length(coalesce(regexp_replace(p.account_number, '\s', '', 'g'), '')) >= 4
      and s.people >= (r.params->>'count')::int
      and not exists (select 1 from compliance_alerts a where a.rule_key = r.key and a.user_id = t.user_id
        and (a.status <> 'cleared' or a.created_at > now() - make_interval(days => (r.params->>'days')::int)))
    order by t.user_id, t.created_at desc
    on conflict (rule_key, transaction_id) do nothing;
    get diagnostics c = row_count; n := n + c;
  end if;
  return n;
end $$;
revoke all on function compliance_scan(interval) from public, anon, authenticated;
grant execute on function compliance_scan(interval) to service_role;

-- First of two approvals of an identity or address submission, when that rule is on. The document is stored with it, so
-- an approval never carries over to a file sent later.
create table if not exists kyc_first_approvals (
  submission_id uuid primary key,
  admin_id uuid not null,
  document text,
  approved_at timestamptz not null default now()
);
alter table kyc_first_approvals enable row level security;
revoke all on table kyc_first_approvals from public, anon, authenticated;
grant all on table kyc_first_approvals to service_role;

do $$
begin
  if to_regclass('public.exchange_rates') is not null then
    alter table exchange_rates add column if not exists market_rate numeric, add column if not exists market_rate_at timestamptz;
  end if;
  if to_regclass('public.payment_methods') is not null then
    alter table payment_methods add column if not exists reference_format text, add column if not exists regions text[];
  end if;
  if to_regclass('public.hub_service_lines') is not null then
    alter table hub_service_lines add column if not exists translations jsonb not null default '{}'::jsonb, add column if not exists region_states jsonb not null default '{}'::jsonb;
  end if;
  if to_regclass('public.admin_users') is not null then
    alter table admin_users add column if not exists regions text[];
  end if;
end $$;

-- Office reads some lists straight from the database. This applies the API's rule there too: a staff member with an
-- authenticator sees nothing until the code is entered. RESTRICTIVE policies only ever take access away, and everyone
-- else (customers, sellers, staff without an authenticator) passes unchanged.
do $$
declare t text;
begin
  if to_regclass('public.admin_users') is null or to_regclass('auth.mfa_factors') is null then return; end if;
  execute $f$
    create or replace function public.office_second_step_done() returns boolean
    language sql stable security definer set search_path = public, pg_temp as $b$
      select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'aal', 'aal1') = 'aal2'
        or not exists (select 1 from public.admin_users a join auth.mfa_factors f on f.user_id = a.id
          where a.id = (nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid and f.status::text = 'verified')
    $b$
  $f$;
  revoke all on function public.office_second_step_done() from public;
  grant execute on function public.office_second_step_done() to anon, authenticated, service_role;
  foreach t in array array['transactions', 'users', 'recipients', 'kyc_submissions', 'payment_methods', 'bitbanker_client_refs', 'referral_rewards'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop policy if exists office_second_step on public.%I', t);
      execute format('create policy office_second_step on public.%I as restrictive for all to authenticated using ((select public.office_second_step_done()))', t);
    end if;
  end loop;
end $$;
commit;
