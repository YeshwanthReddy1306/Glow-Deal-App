-- Per-store affiliate link template, e.g. 'https://network.example/?id=YOURID&url={url}'.
-- {url} = URL-encoded product link, {raw_url} = link as-is. Null = plain store link.
alter table public.stores add column affiliate_template text;

drop view if exists public.variant_best cascade;
drop view if exists public.variant_prices cascade;

create view public.variant_prices with (security_invoker = true) as
select l.variant_id, l.id as listing_id, s.id as store_id, s.name as store_name, s.source_type, l.url,
       s.affiliate_template,
       case when o.mismatch then null else o.price end as price,
       o.mrp,
       case when o.mismatch then null else o.in_stock end as in_stock,
       o.checked_at, s.sort_order
from public.listings l
join public.stores s on s.id = l.store_id and s.enabled
left join public.offers o on o.listing_id = l.id
where l.active;

create view public.variant_best with (security_invoker = true) as
select distinct on (vp.variant_id) vp.variant_id, vp.store_id, vp.store_name, vp.price, vp.checked_at,
  (select count(*) from public.variant_prices x where x.variant_id = vp.variant_id and x.in_stock and x.price is not null) as store_count
from public.variant_prices vp
where vp.in_stock and vp.price is not null
order by vp.variant_id, vp.price asc, vp.checked_at desc;
