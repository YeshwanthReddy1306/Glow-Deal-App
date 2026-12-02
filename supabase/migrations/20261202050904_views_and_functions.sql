alter table public.listings add column if not exists expect_text text;   -- text the store's product name must contain (e.g. the shade)
alter table public.offers add column if not exists fetched_name text,
  add column if not exists mismatch boolean not null default false;     -- page turned out to be another variant

-- Per-variant comparison rows (what the product screen shows). Mismatched pages never show a price.
create view public.variant_prices with (security_invoker = true) as
select l.variant_id, l.id as listing_id, s.id as store_id, s.name as store_name, s.source_type, l.url,
       case when o.mismatch then null else o.price end as price,
       o.mrp,
       case when o.mismatch then null else o.in_stock end as in_stock,
       o.checked_at, s.sort_order
from public.listings l
join public.stores s on s.id = l.store_id and s.enabled
left join public.offers o on o.listing_id = l.id
where l.active;

-- Best in-stock price per variant
create view public.variant_best with (security_invoker = true) as
select distinct on (vp.variant_id) vp.variant_id, vp.store_id, vp.store_name, vp.price, vp.checked_at,
  (select count(*) from public.variant_prices x where x.variant_id = vp.variant_id and x.in_stock and x.price is not null) as store_count
from public.variant_prices vp
where vp.in_stock and vp.price is not null
order by vp.variant_id, vp.price asc, vp.checked_at desc;

create function public.search_products(q text, cat text default null)
returns table (product_id uuid, brand text, name text, category text, subcategory text, image_url text,
               from_price numeric, store_count bigint)
language sql stable security invoker set search_path = public, extensions as $$
  select p.id, p.brand, p.name, p.category, p.subcategory, p.image_url,
         min(b.price) as from_price, coalesce(max(b.store_count),0) as store_count
  from products p
  left join variants v on v.product_id = p.id
  left join variant_best b on b.variant_id = v.id
  where (cat is null or p.category = cat)
    and (coalesce(q,'') = '' or (p.brand || ' ' || p.name || ' ' || p.subcategory) ilike '%' || q || '%'
         or similarity(p.brand || ' ' || p.name || ' ' || p.subcategory, q) > 0.2)
  group by p.id
  order by (min(b.price) is null), similarity(p.brand || ' ' || p.name, coalesce(q,'')) desc, p.name
  limit 50;
$$;

create function public.todays_drops(lim int default 10)
returns table (product_id uuid, variant_id uuid, brand text, name text, variant_label text,
               price numeric, prev_price numeric, mrp numeric, store_name text, store_count bigint)
language sql stable security invoker set search_path = public as $$
  with prev as (
    select distinct on (l.variant_id) l.variant_id, ph.price as prev_price
    from price_history ph join listings l on l.id = ph.listing_id
    where ph.recorded_at < now() - interval '20 hours' and ph.in_stock and ph.price is not null
    order by l.variant_id, ph.recorded_at desc
  )
  select p.id, v.id, p.brand, p.name,
         coalesce(v.shade_name, trim(both from coalesce(v.size_value::text,'') || ' ' || coalesce(v.size_unit,''))),
         b.price, prev.prev_price, v.mrp, b.store_name, b.store_count
  from variant_best b
  join variants v on v.id = b.variant_id
  join products p on p.id = v.product_id
  join prev on prev.variant_id = b.variant_id
  where b.price < prev.prev_price
  order by (prev.prev_price - b.price) desc
  limit lim;
$$;

-- Records one fetch result; writes price history only when price or stock changed.
create function public.record_offer(p_listing uuid, p_price numeric, p_mrp numeric, p_in_stock boolean,
                                    p_name text, p_mismatch boolean, p_error text)
returns void language plpgsql security definer set search_path = public as $$
declare prev record;
begin
  select price, in_stock into prev from offers where listing_id = p_listing;
  if p_error is not null then
    insert into offers(listing_id, checked_at, last_error, fail_count)
    values (p_listing, now(), p_error, 1)
    on conflict (listing_id) do update set checked_at = now(), last_error = p_error, fail_count = offers.fail_count + 1;
    return;
  end if;
  insert into offers(listing_id, price, mrp, in_stock, checked_at, last_error, fail_count, fetched_name, mismatch)
  values (p_listing, p_price, p_mrp, p_in_stock, now(), null, 0, p_name, p_mismatch)
  on conflict (listing_id) do update set price = excluded.price, mrp = coalesce(excluded.mrp, offers.mrp),
    in_stock = excluded.in_stock, checked_at = now(), last_error = null, fail_count = 0,
    fetched_name = excluded.fetched_name, mismatch = excluded.mismatch;
  if not p_mismatch and (prev is null or prev.price is distinct from p_price or prev.in_stock is distinct from p_in_stock) then
    insert into price_history(listing_id, price, in_stock) values (p_listing, p_price, p_in_stock);
  end if;
end $$;
revoke execute on function public.record_offer(uuid, numeric, numeric, boolean, text, boolean, text) from public, anon, authenticated;
grant execute on function public.record_offer(uuid, numeric, numeric, boolean, text, boolean, text) to service_role;
