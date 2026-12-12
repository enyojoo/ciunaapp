-- Home tile copy: Send and Experts as in the design system. Food and Mart keep their existing copy. Safe to re-run; changes text only.
-- Office > Hub Services stays the place to edit this later.
-- Verify after: select slug, title, short_description from hub_service_lines order by sort_order;

update hub_service_lines set title = 'Send', short_description = 'Money home' where slug in ('send', 'send-money', 'transfer');
update hub_service_lines set short_description = 'Stylist, tutor, guide' where slug = 'experts';
