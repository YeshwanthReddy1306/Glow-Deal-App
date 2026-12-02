-- How prices get refreshed:
--  * every 10 min, enqueue_page_fetches() asks pg_net (from the database server) for up to 2 product
--    pages per store (Nykaa, Purplle). Nykaa refused the same robots-allowed pages from the
--    edge-function network, so pages are requested from here.
--  * 3 min later, pg_cron calls the refresh-prices edge function, which parses those pages,
--    calls official APIs (Flipkart once configured) and sends price alerts.
-- Prerequisite (run once, not stored in git):
--   select vault.create_secret('<random hex>', 'refresh_prices_cron_secret', 'cron -> refresh-prices');

create function public.check_cron_secret(p text)
returns boolean language sql stable security definer set search_path = public, vault as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'refresh_prices_cron_secret' and decrypted_secret = p);
$$;
revoke execute on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;

create table public.page_fetches (
  request_id bigint primary key,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.page_fetches enable row level security;

create function public.enqueue_page_fetches(per_store int default 2)
returns int language plpgsql security definer set search_path = public, extensions as $$
declare r record; n int := 0;
begin
  for r in
    select * from (
      select l.id, l.url, l.store_id,
             row_number() over (partition by l.store_id order by o.checked_at nulls first) rn
      from listings l
      join stores s on s.id = l.store_id and s.enabled
      left join offers o on o.listing_id = l.id
      where l.active and l.store_id in ('nykaa','purplle')
        and not exists (select 1 from page_fetches f where f.listing_id = l.id)
        and (o.checked_at is null
             or o.checked_at < now() - make_interval(hours => least(48, 3 * power(2, least(o.fail_count, 4))::int)))
    ) q where rn <= per_store
  loop
    insert into page_fetches(request_id, listing_id)
    values (net.http_get(r.url,
              headers := '{"User-Agent":"Mozilla/5.0 (compatible; GlowdealBot/0.1; +https://github.com/YeshwanthReddy1306)","Accept":"text/html"}'::jsonb,
              timeout_milliseconds := 25000),
            r.id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.enqueue_page_fetches(int) from public, anon, authenticated;

create function public.take_fetched_pages(lim int default 20)
returns table (listing_id uuid, expect_text text, status_code int, content text, error_msg text)
language plpgsql security definer set search_path = public, net as $$
begin
  return query
  with done as (
    select f.request_id, f.listing_id, r.status_code, r.content, r.error_msg
    from public.page_fetches f
    join net._http_response r on r.id = f.request_id
    order by f.created_at
    limit lim
  ), del as (
    delete from public.page_fetches f using done d where f.request_id = d.request_id
  )
  select d.listing_id, l.expect_text, d.status_code, d.content, d.error_msg
  from done d join public.listings l on l.id = d.listing_id;
  delete from public.page_fetches where created_at < now() - interval '10 minutes'
    and request_id not in (select id from net._http_response);
end $$;
revoke execute on function public.take_fetched_pages(int) from public, anon, authenticated;
grant execute on function public.take_fetched_pages(int) to service_role;

-- API-based stores only (Flipkart now; Amazon later)
create function public.next_listings_to_refresh(lim int default 25)
returns table (listing_id uuid, store_id text, url text, external_id text, expect_text text)
language sql stable security definer set search_path = public as $$
  select l.id, l.store_id, l.url, l.external_id, l.expect_text
  from listings l
  join stores s on s.id = l.store_id and s.enabled and s.source_type <> 'scrape'
  left join offers o on o.listing_id = l.id
  where l.active
    and (o.checked_at is null
         or o.checked_at < now() - make_interval(hours => least(48, 3 * power(2, least(o.fail_count, 4))::int)))
  order by o.checked_at nulls first
  limit lim;
$$;
revoke execute on function public.next_listings_to_refresh(int) from public, anon, authenticated;
grant execute on function public.next_listings_to_refresh(int) to service_role;

select cron.schedule('enqueue-page-fetches', '*/10 * * * *', $$ select public.enqueue_page_fetches(2); $$);
select cron.schedule('refresh-prices', '3-59/10 * * * *', $$
  select net.http_post(
    url := 'https://ifwrjwgdxyhzhhufwuqx.supabase.co/functions/v1/refresh-prices',
    headers := jsonb_build_object('Content-Type','application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'refresh_prices_cron_secret')),
    body := '{}'::jsonb, timeout_milliseconds := 150000);
$$);
