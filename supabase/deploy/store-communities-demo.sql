-- Optional: give the two demo Mart stores a community so the Community filter has something to show in Mart.
-- Run after store-communities.sql. Safe to re-run. Real stores set their own communities in Seller / Office.
update hub_vendors set communities = '{chinese}' where slug = 'demo-guangzhou-market' and communities = '{}';
update hub_vendors set communities = '{latin_american}' where slug = 'demo-latina-despensa' and communities = '{}';
select slug, communities from hub_vendors where slug in ('demo-guangzhou-market','demo-latina-despensa');
