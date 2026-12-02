-- No login in the MVP: each app install creates a random install_id (kept on the phone) and
-- uses it for its wishlist and alerts through the functions below. These tables have RLS on and
-- no policies, so they can't be read directly; the install_id works like a private key.
-- (Supabase's linter flags these functions as callable by anon. That is intentional.)

create table public.devices (
  install_id uuid primary key,
  push_token text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.wishlist (
  install_id uuid not null references public.devices(install_id) on delete cascade,
  variant_id uuid not null references public.variants(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (install_id, variant_id)
);
create table public.price_alerts (
  install_id uuid not null references public.devices(install_id) on delete cascade,
  variant_id uuid not null references public.variants(id) on delete cascade,
  target_price numeric not null check (target_price > 0),
  last_notified_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (install_id, variant_id)
);
create index wishlist_variant_idx on public.wishlist(variant_id);
create index price_alerts_variant_idx on public.price_alerts(variant_id);
alter table public.devices enable row level security;
alter table public.wishlist enable row level security;
alter table public.price_alerts enable row level security;

create function public.register_device(p_install uuid, p_push_token text default null)
returns void language sql security definer set search_path = public as $$
  insert into devices(install_id, push_token) values (p_install, p_push_token)
  on conflict (install_id) do update
    set push_token = coalesce(excluded.push_token, devices.push_token), updated_at = now();
$$;

create function public.set_wishlist(p_install uuid, p_variant uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into devices(install_id) values (p_install) on conflict do nothing;
  if p_on then
    insert into wishlist(install_id, variant_id) values (p_install, p_variant) on conflict do nothing;
  else
    delete from wishlist where install_id = p_install and variant_id = p_variant;
  end if;
end $$;

create function public.set_alert(p_install uuid, p_variant uuid, p_target numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into devices(install_id) values (p_install) on conflict do nothing;
  if p_target is null then
    delete from price_alerts where install_id = p_install and variant_id = p_variant;
  else
    insert into price_alerts(install_id, variant_id, target_price) values (p_install, p_variant, p_target)
    on conflict (install_id, variant_id) do update set target_price = excluded.target_price, last_notified_at = null;
    insert into wishlist(install_id, variant_id) values (p_install, p_variant) on conflict do nothing;
  end if;
end $$;

create function public.my_wishlist(p_install uuid)
returns table (variant_id uuid, product_id uuid, brand text, name text, variant_label text, shade_hex text,
               best_price numeric, best_store text, target_price numeric)
language sql stable security definer set search_path = public as $$
  select v.id, p.id, p.brand, p.name,
         coalesce(v.shade_name, trim(both from coalesce(v.size_value::text,'') || ' ' || coalesce(v.size_unit,''))),
         v.shade_hex, b.price, b.store_name, a.target_price
  from wishlist w
  join variants v on v.id = w.variant_id
  join products p on p.id = v.product_id
  left join variant_best b on b.variant_id = v.id
  left join price_alerts a on a.install_id = w.install_id and a.variant_id = w.variant_id
  where w.install_id = p_install
  order by w.created_at desc;
$$;

create function public.due_alerts()
returns table (install_id uuid, variant_id uuid, push_token text, target_price numeric, price numeric,
               store_name text, product_name text, brand text, variant_label text)
language sql stable security definer set search_path = public as $$
  select a.install_id, a.variant_id, d.push_token, a.target_price, b.price, b.store_name, p.name, p.brand,
         coalesce(v.shade_name, trim(both from coalesce(v.size_value::text,'') || ' ' || coalesce(v.size_unit,'')))
  from price_alerts a
  join devices d on d.install_id = a.install_id
  join variant_best b on b.variant_id = a.variant_id
  join variants v on v.id = a.variant_id
  join products p on p.id = v.product_id
  where b.price <= a.target_price and d.push_token is not null
    and (a.last_notified_at is null or a.last_notified_at < now() - interval '24 hours');
$$;
revoke execute on function public.due_alerts() from public, anon, authenticated;
grant execute on function public.due_alerts() to service_role;

create function public.mark_alert_sent(p_install uuid, p_variant uuid)
returns void language sql security definer set search_path = public as $$
  update price_alerts set last_notified_at = now() where install_id = p_install and variant_id = p_variant;
$$;
revoke execute on function public.mark_alert_sent(uuid, uuid) from public, anon, authenticated;
grant execute on function public.mark_alert_sent(uuid, uuid) to service_role;

create function public.best_deals(lim int default 30)
returns table (product_id uuid, variant_id uuid, brand text, name text, variant_label text,
               price numeric, mrp numeric, discount_pct int, store_name text, store_count bigint, checked_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select p.id, v.id, p.brand, p.name,
         coalesce(v.shade_name, trim(both from coalesce(v.size_value::text,'') || ' ' || coalesce(v.size_unit,''))),
         b.price, v.mrp, round(100 * (v.mrp - b.price) / v.mrp)::int, b.store_name, b.store_count, b.checked_at
  from variant_best b
  join variants v on v.id = b.variant_id
  join products p on p.id = v.product_id
  where v.mrp is not null and b.price < v.mrp
  order by (v.mrp - b.price) / v.mrp desc
  limit lim;
$$;
