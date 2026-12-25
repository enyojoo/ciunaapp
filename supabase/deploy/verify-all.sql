-- Read-only check of the Ciuna deploy files. Paste into the Supabase SQL Editor and run.
-- Every row is one thing a deploy file should have created; rows with ok = false (shown first) mean that file was not fully run.
-- It changes nothing.
with checks as (
  -- 1. seller-portal-all.sql
  select 'seller-portal-all.sql' as file, 'table ' || t as what, to_regclass('public.' || t) is not null as ok
    from unnest(array['merchants','merchant_members','merchant_invites','merchant_applications','kyb_profiles','merchant_documents','merchant_payout_methods','audit_log',
                      'fee_plans','fee_rules','marketplace_settings','ledger_accounts','ledger_txns','ledger_entries','order_fees','payouts',
                      'merchant_notification_prefs','telegram_links','seller_outbox','reviews','order_messages','favorites']) as t
  union all
  select 'seller-portal-all.sql', 'function ' || f, exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = f)
    from unnest(array['ledger_post','seller_notify','seller_outbox_claim','review_submit','review_reply','review_moderate','message_send','messages_mark_read','marketplace_analytics']) as f
  union all
  -- 2. rate-limits.sql
  select 'rate-limits.sql', 'table rate_limit_hits', to_regclass('public.rate_limit_hits') is not null
  union all
  select 'rate-limits.sql', 'function rate_limit_hit', exists (select 1 from pg_proc where proname = 'rate_limit_hit')
  union all
  -- 3. office-queues.sql
  select 'office-queues.sql', 'tables reason_templates, office_saved_views', to_regclass('public.reason_templates') is not null and to_regclass('public.office_saved_views') is not null
  union all
  select 'office-queues.sql', 'function office_claim', exists (select 1 from pg_proc where proname = 'office_claim')
  union all
  -- 26. seller-where-you-serve.sql
  select 'seller-where-you-serve.sql', 'column ' || c, exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2))
    from unnest(array['merchants.service_cities','merchants.headline','hub_vendors.delivery_request_cities','expert_profiles.city']) as c
  union all
  -- 5. storefront-details.sql
  select 'storefront-details.sql', 'column ' || c, exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2))
    from unnest(array[
      'merchants.time_zone',
      'hub_vendors.opening_hours','hub_vendors.time_zone','hub_vendors.min_order_amount','hub_vendors.min_order_currency','hub_vendors.cover_url','hub_vendors.verification_tier',
      'marketplace_zones.eta_minutes',
      'expert_profiles.languages','expert_profiles.time_zone','expert_profiles.credentials','expert_profiles.years_experience','expert_profiles.is_verified','expert_profiles.verification_tier'
    ]) as c
  union all
  -- 6. support-requests.sql
  select 'support-requests.sql', 'table ' || t, to_regclass('public.' || t) is not null
    from unnest(array['support_requests','support_messages']) as t
  union all
  select 'support-requests.sql', 'function ' || f, exists (select 1 from pg_proc where proname = f)
    from unnest(array['support_create','support_send','support_resolve','support_mark_read']) as f
  union all
  -- send-limit-plans.sql
  select 'send-limit-plans.sql', 'column send_limits.daily_amount', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'send_limits' and column_name = 'daily_amount')
  union all
  -- 7. send-limits.sql
  select 'send-limits.sql', 'table send_limits', to_regclass('public.send_limits') is not null
  union all
  select 'send-limits.sql', 'function send_usage', exists (select 1 from pg_proc where proname = 'send_usage')
  union all
  -- 8. push-tokens.sql
  select 'push-tokens.sql', 'table push_tokens', to_regclass('public.push_tokens') is not null
  union all
  -- 9. account-deletion.sql
  select 'account-deletion.sql', 'table account_deletions', to_regclass('public.account_deletions') is not null
  union all
  select 'account-deletion.sql', 'column users.deleted_at', exists (select 1 from information_schema.columns where table_name = 'users' and column_name = 'deleted_at')
  union all
  select 'account-deletion.sql', 'function account_request_deletion', exists (select 1 from pg_proc where proname = 'account_request_deletion')
  union all
  select 'account-deletion.sql', 'function account_purge_due', exists (select 1 from pg_proc where proname = 'account_purge_due')
  union all
  -- 10. push-preferences.sql
  select 'push-preferences.sql', 'table push_preferences', to_regclass('public.push_preferences') is not null
  union all
  select 'quiet-hours.sql', 'column push_preferences.quiet_start', exists (select 1 from information_schema.columns where table_name = 'push_preferences' and column_name = 'quiet_start')
  union all
  select 'expert-main-category.sql', 'column expert_profiles.main_category', exists (select 1 from information_schema.columns where table_name = 'expert_profiles' and column_name = 'main_category')
  union all
  select 'product-main-category.sql', 'column hub_products.main_category', exists (select 1 from information_schema.columns where table_name = 'hub_products' and column_name = 'main_category')
  union all
  select 'expert-slot-alerts.sql', 'table expert_slot_alerts', to_regclass('public.expert_slot_alerts') is not null
  union all
  select 'payment-expiry.sql', 'column transactions.payment_expires_at', exists (select 1 from information_schema.columns where table_name = 'transactions' and column_name = 'payment_expires_at')
  union all
  select 'payment-expiry.sql', 'function cancel_transfer', exists (select 1 from pg_proc where proname = 'cancel_transfer')
  union all
  select 'payment-expiry.sql', 'function expire_stale_transfers', exists (select 1 from pg_proc where proname = 'expire_stale_transfers')
  union all
  select 'booking-reminders.sql', 'column expert_bookings.reminder_sent_at', exists (select 1 from information_schema.columns where table_name = 'expert_bookings' and column_name = 'reminder_sent_at')
  union all
  select 'transfer-events.sql', 'table transfer_events', to_regclass('public.transfer_events') is not null
  union all
  select 'transfer-events.sql', 'trigger transfer_events_log', exists (select 1 from pg_trigger where tgname = 'transfer_events_log')
  union all
  select 'transfer-events.sql', 'column push_preferences.transfers', exists (select 1 from information_schema.columns where table_name = 'push_preferences' and column_name = 'transfers')
  union all
  select 'store-pause.sql', 'column hub_vendors.is_paused', exists (select 1 from information_schema.columns where table_name = 'hub_vendors' and column_name = 'is_paused')
  union all
  select 'push-preferences.sql', 'column marketplace_events.notified_at', exists (select 1 from information_schema.columns where table_name = 'marketplace_events' and column_name = 'notified_at')
  union all
  select 'store-communities.sql', 'column ' || c, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2))
    from unnest(array['merchants.communities', 'hub_vendors.communities']) as c
  union all
  select 'expert-credentials-review.sql', 'column ' || c, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2))
    from unnest(array['expert_profiles.credentials_review', 'expert_profiles.credentials_review_reason', 'expert_profiles.credentials_reviewed_by', 'expert_profiles.credentials_reviewed_at']) as c
  union all
  select 'pickup-and-delivery-requests.sql', 'table ' || c, to_regclass('public.' || c) is not null
    from unnest(array['vendor_pickup_points', 'marketplace_order_delivery']) as c
  union all
  select 'pickup-and-delivery-requests.sql', 'column ' || c, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2))
    from unnest(array['hub_vendors.delivery_requests_enabled', 'marketplace_orders.pickup_point_id', 'marketplace_orders.pickup_slot_start', 'marketplace_orders.pickup_code', 'marketplace_orders.pickup_reminder_sent_at', 'marketplace_orders.delivery_nudge_sent_at']) as c
  union all
  select 'pickup-and-delivery-requests.sql', 'function ' || f, exists (select 1 from pg_proc where proname = f)
    from unnest(array['marketplace_pickup_ready', 'marketplace_handover', 'marketplace_arrange_delivery', 'marketplace_claim_pickup_reminders', 'marketplace_claim_delivery_nudges', 'marketplace_logistics_exceptions', 'marketplace_logistics_stats', 'marketplace_add_note']) as f
  union all
  select 'user-phone-digits.sql', 'column ' || c, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2))
    from unnest(array['users.phone_digits']) as c
  union all
  select 'bitbanker-payment-window.sql', 'column ' || c, exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = split_part(c, '.', 1) and column_name = split_part(c, '.', 2))
    from unnest(array['transactions.rate_locked_until']) as c
  union all
  select 'listing-review-gate.sql', 'column expert_services.reviewed_at', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'expert_services' and column_name = 'reviewed_at')
  union all
  select 'listing-review-gate.sql', 'trigger marketplace_listing_review_guard', exists (select 1 from pg_trigger where tgname = 'marketplace_listing_review_guard')
  union all
  select 'office-order-actions.sql', 'table order_disputes', to_regclass('public.order_disputes') is not null
  union all
  select 'office-order-actions.sql', 'column marketplace_refunds.request_key', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'marketplace_refunds' and column_name = 'request_key')
  union all
  select 'office-order-actions.sql', 'function ' || f, exists (select 1 from pg_proc where proname = f)
    from unnest(array['marketplace_office_refund', 'marketplace_office_reschedule', 'earning_apply_refund']) as f
  union all
  select 'office-approvals.sql', 'table office_change_requests', to_regclass('public.office_change_requests') is not null
  union all
  select 'kyb-service-lines.sql', 'table kyb_line_requirements', to_regclass('public.kyb_line_requirements') is not null
  union all
  select 'office-roles.sql', 'constraint admin_users_role_check', to_regclass('public.admin_users') is null or exists (select 1 from pg_constraint where conname = 'admin_users_role_check')
  union all
  select 'dispute-holds.sql', 'function earning_hold_for_dispute', exists (select 1 from pg_proc where proname = 'earning_hold_for_dispute')
  union all
  select 'dispute-holds.sql', 'trigger order_disputes_hold', exists (select 1 from pg_trigger where tgname = 'order_disputes_hold')
  union all
  select 'dispute-holds.sql', 'trigger payouts_dispute_hold', exists (select 1 from pg_trigger where tgname = 'payouts_dispute_hold')
  union all
  select 'saved-addresses.sql', 'column delivery_addresses.archived_at', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'delivery_addresses' and column_name = 'archived_at')
  union all
  select 'email-changes.sql', 'table email_changes', to_regclass('public.email_changes') is not null
  union all
  select 'product-options.sql', 'column hub_products.options', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hub_products' and column_name = 'options')
  union all
  select 'product-options.sql', 'column hub_cart_items.options_key', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hub_cart_items' and column_name = 'options_key')
  union all
  select 'cities-categories.sql', 'table platform_cities', to_regclass('public.platform_cities') is not null
  union all
  select 'cities-categories.sql', 'table platform_categories', to_regclass('public.platform_categories') is not null
  union all
  select 'broadcasts.sql', 'table broadcasts', to_regclass('public.broadcasts') is not null
  union all
  select 'broadcasts.sql', 'column push_preferences.announcements', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'push_preferences' and column_name = 'announcements')
  union all
  select 'broadcasts.sql', 'function broadcast_next_batch', exists (select 1 from pg_proc where proname = 'broadcast_next_batch')
  union all
  select 'yookassa-refunds.sql', 'column marketplace_refunds.provider_cancel_reason', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'marketplace_refunds' and column_name = 'provider_cancel_reason')
  union all
  select 'profile-fields.sql', 'column merchants.name_translations', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'merchants' and column_name = 'name_translations')
  union all
  select 'profile-fields.sql', 'column merchants.cuisine', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'merchants' and column_name = 'cuisine')
  union all
  select 'profile-fields.sql', 'column merchants.intro_video_url', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'merchants' and column_name = 'intro_video_url')
  union all
  select 'profile-fields.sql', 'column hub_vendors.cuisine', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hub_vendors' and column_name = 'cuisine')
  union all
  select 'profile-fields.sql', 'column expert_profiles.intro_video_url', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'expert_profiles' and column_name = 'intro_video_url')
  union all
  select 'product-drafts.sql', 'table product_drafts', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'product_drafts')
  union all
  select 'service-line-soon.sql', 'column hub_service_lines.coming_soon', (to_regclass('public.hub_service_lines') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hub_service_lines' and column_name = 'coming_soon'))
  union all
  select 'customer-screens.sql', 'column support_requests.transaction_ref', (to_regclass('public.support_requests') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'support_requests' and column_name = 'transaction_ref'))
  union all
  select 'customer-screens.sql', 'table order_attachments', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'order_attachments')
  union all
  select 'customer-screens.sql', 'function user_sessions_list', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'user_sessions_list')
  union all
  select 'customer-screens.sql', 'column merchants.pickup_hold_days', (to_regclass('public.merchants') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'merchants' and column_name = 'pickup_hold_days'))
  union all
  select 'mobile-money.sql', 'column currencies.mobile_money_payouts', (to_regclass('public.currencies') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'currencies' and column_name = 'mobile_money_payouts'))
  union all
  select 'signed-in-devices.sql', 'table user_session_devices', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'user_session_devices')
  union all
  select 'signed-in-devices.sql', 'column user_session_devices.net', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'user_session_devices' and column_name = 'net')
  union all
  select 'signed-in-devices.sql', 'function user_devices_list', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'user_devices_list')
  union all
  select 'service-photos.sql', 'column expert_services.image_url', exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'expert_services' and column_name = 'image_url')
  union all
  select 'office-controls.sql', 'table compliance_rules', (to_regclass('public.admin_users') is null or to_regclass('public.compliance_rules') is not null)
  union all
  select 'office-controls.sql', 'table compliance_alerts', (to_regclass('public.admin_users') is null or to_regclass('public.compliance_alerts') is not null)
  union all
  select 'office-controls.sql', 'table kyc_first_approvals', (to_regclass('public.admin_users') is null or to_regclass('public.kyc_first_approvals') is not null)
  union all
  select 'office-controls.sql', 'column exchange_rates.market_rate', (to_regclass('public.exchange_rates') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'exchange_rates' and column_name = 'market_rate'))
  union all
  select 'office-controls.sql', 'column exchange_rates.market_rate_at', (to_regclass('public.exchange_rates') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'exchange_rates' and column_name = 'market_rate_at'))
  union all
  select 'office-controls.sql', 'column payment_methods.reference_format', (to_regclass('public.payment_methods') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'payment_methods' and column_name = 'reference_format'))
  union all
  select 'office-controls.sql', 'column payment_methods.regions', (to_regclass('public.payment_methods') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'payment_methods' and column_name = 'regions'))
  union all
  select 'office-controls.sql', 'column hub_service_lines.translations', (to_regclass('public.hub_service_lines') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hub_service_lines' and column_name = 'translations'))
  union all
  select 'office-controls.sql', 'column hub_service_lines.region_states', (to_regclass('public.hub_service_lines') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hub_service_lines' and column_name = 'region_states'))
  union all
  select 'office-controls.sql', 'column admin_users.regions', (to_regclass('public.admin_users') is null or exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'admin_users' and column_name = 'regions'))
  union all
  select 'office-controls.sql', 'function compliance_scan', exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'compliance_scan')
  union all
  select 'office-controls.sql', 'function office_second_step_done', (to_regclass('public.admin_users') is null or to_regclass('auth.mfa_factors') is null or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'office_second_step_done'))
  union all
  select 'office-screens.sql', 'table office_notes', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'office_notes')
  union all
  select 'office-screens.sql', 'table office_claims', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'office_claims')
  union all
  select 'office-screens.sql', 'table office_payout_holds', exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'office_payout_holds')
  union all
  select 'seller-screens.sql', 'table merchant_saved_replies', (to_regclass('public.merchants') is null or to_regclass('public.merchant_saved_replies') is not null)
  union all
  select 'seller-screens.sql', 'table merchant_security', (to_regclass('public.merchants') is null or to_regclass('public.merchant_security') is not null)
  union all
  select 'seller-screens.sql', 'table merchant_confirm_codes', (to_regclass('public.merchants') is null or to_regclass('public.merchant_confirm_codes') is not null)
)
select file, what, ok from checks order by ok, file, what;

-- Second check: seeded data. Run it only after the first query shows no false rows (it reads those tables).
-- Expect templates >= 8 and both settings true.
select (select count(*) from reason_templates) >= 8 as office_queues_has_8_reason_templates,
       exists (select 1 from marketplace_settings where key = 'low_stock_threshold') as seller_screens_low_stock_setting,
       exists (select 1 from marketplace_settings where key = 'document_expiry_warning_days') as seller_screens_expiry_setting;

-- Optional files are not checked here: marketplace-cron.sql (check `select * from cron.job;`) and demo-data.sql
-- (`select count(*) from hub_products where owner_team = 'demo';` returns 18 when it was run).
