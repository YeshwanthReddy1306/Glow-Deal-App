create extension if not exists pg_trgm;

create table public.stores (
  id text primary key,
  name text not null,
  base_url text not null,
  source_type text not null check (source_type in ('flipkart_api','amazon_api','scrape')),
  enabled boolean not null default true,
  sort_order int not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  name text not null,
  category text not null check (category in ('skincare','makeup','haircare','bodycare','fragrance')),
  subcategory text not null,
  image_url text,
  created_at timestamptz not null default now()
);
create index products_search_idx on public.products using gin ((brand || ' ' || name || ' ' || subcategory) gin_trgm_ops);

-- One row per exact sellable thing: a size, or a shade (+size)
create table public.variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  size_value numeric,
  size_unit text check (size_unit in ('ml','g','pcs')),
  shade_name text,
  shade_hex text,
  mrp numeric,
  unique (product_id, size_value, size_unit, shade_name)
);
create index variants_product_idx on public.variants(product_id);

-- Exact-match mapping: this variant on this store lives at this URL
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.variants(id) on delete cascade,
  store_id text not null references public.stores(id),
  url text not null,
  external_id text,
  active boolean not null default true,
  unique (variant_id, store_id)
);
create index listings_store_idx on public.listings(store_id);

-- Latest known price per listing
create table public.offers (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  price numeric,
  mrp numeric,
  in_stock boolean,
  checked_at timestamptz,
  last_error text,
  fail_count int not null default 0
);

create table public.price_history (
  id bigint generated always as identity primary key,
  listing_id uuid not null references public.listings(id) on delete cascade,
  price numeric,
  in_stock boolean,
  recorded_at timestamptz not null default now()
);
create index price_history_listing_idx on public.price_history(listing_id, recorded_at desc);

alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.variants enable row level security;
alter table public.listings enable row level security;
alter table public.offers enable row level security;
alter table public.price_history enable row level security;

create policy "public read" on public.stores for select using (true);
create policy "public read" on public.products for select using (true);
create policy "public read" on public.variants for select using (true);
create policy "public read" on public.listings for select using (active);
create policy "public read" on public.offers for select using (true);
create policy "public read" on public.price_history for select using (true);

insert into public.stores (id, name, base_url, source_type, sort_order) values
 ('nykaa','Nykaa','https://www.nykaa.com','scrape',1),
 ('purplle','Purplle','https://www.purplle.com','scrape',2),
 ('amazon','Amazon','https://www.amazon.in','scrape',3),
 ('flipkart','Flipkart','https://www.flipkart.com','flipkart_api',4),
 ('tira','Tira','https://www.tirabeauty.com','scrape',5),
 ('myntra','Myntra','https://www.myntra.com','scrape',6);

-- NOTE: the live project first created user-account based wishlist/alert tables here and
-- replaced them in 20261202051541_device_based_wishlist_alerts. They are omitted from this
-- file so a fresh setup goes straight to the final design.
