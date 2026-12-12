-- Home tile copy as in the design system (MobileHome / ServiceTile). Safe to re-run; changes text only.
-- Office > Hub Services stays the place to edit this later.
-- Verify after: select slug, title, short_description from hub_service_lines order by sort_order;

update hub_service_lines set short_description = 'Restaurants near you' where slug = 'food';
update hub_service_lines set short_description = 'Groceries and goods'  where slug = 'mart';
update hub_service_lines set title = 'Send', short_description = 'Money home' where slug in ('send', 'send-money', 'transfer');
update hub_service_lines set short_description = 'Stylist, tutor, guide' where slug = 'experts';
