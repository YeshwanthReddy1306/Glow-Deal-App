import { supabase } from "./supabase";
import { getInstallId } from "./device";

export type SearchResult = {
  product_id: string;
  brand: string;
  name: string;
  category: string;
  subcategory: string;
  image_url: string | null;
  from_price: number | null;
  store_count: number;
};

export type Deal = {
  product_id: string;
  variant_id: string;
  brand: string;
  name: string;
  variant_label: string;
  price: number;
  mrp: number;
  discount_pct: number;
  store_name: string;
  store_count: number;
  checked_at: string;
};

export type Variant = {
  id: string;
  size_value: number | null;
  size_unit: string | null;
  shade_name: string | null;
  shade_hex: string | null;
  mrp: number | null;
};

export type Product = {
  id: string;
  brand: string;
  name: string;
  category: string;
  subcategory: string;
  image_url: string | null;
  variants: Variant[];
};

export type StorePrice = {
  listing_id: string;
  store_id: string;
  store_name: string;
  source_type: string;
  url: string;
  affiliate_template: string | null;
  price: number | null;
  in_stock: boolean | null;
  checked_at: string | null;
  sort_order: number;
};

/** The link the Buy button opens: the store's affiliate link when one is configured, else the plain product link. */
export function buyUrl(p: Pick<StorePrice, "url" | "affiliate_template">): string {
  if (!p.affiliate_template) return p.url;
  return p.affiliate_template.replace("{url}", encodeURIComponent(p.url)).replace("{raw_url}", p.url);
}

export type WishItem = {
  variant_id: string;
  product_id: string;
  brand: string;
  name: string;
  variant_label: string;
  shade_hex: string | null;
  best_price: number | null;
  best_store: string | null;
  target_price: number | null;
};

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export function variantLabel(v: Variant): string {
  const size = v.size_value != null ? `${Number(v.size_value)} ${v.size_unit ?? ""}`.trim() : "";
  return v.shade_name ? `${v.shade_name}${size ? ` · ${size}` : ""}` : size;
}

export async function searchProducts(q: string, category?: string): Promise<SearchResult[]> {
  const { data, error } = await supabase.rpc("search_products", { q, cat: category ?? null });
  if (error) throw error;
  return (data ?? []).map((r: SearchResult) => ({ ...r, from_price: num(r.from_price), store_count: Number(r.store_count) }));
}

export async function bestDeals(limit = 30): Promise<Deal[]> {
  const { data, error } = await supabase.rpc("best_deals", { lim: limit });
  if (error) throw error;
  return (data ?? []).map((d: Deal) => ({ ...d, price: Number(d.price), mrp: Number(d.mrp) }));
}

export async function getProduct(id: string): Promise<Product> {
  const { data, error } = await supabase
    .from("products")
    .select("id, brand, name, category, subcategory, image_url, variants(id, size_value, size_unit, shade_name, shade_hex, mrp)")
    .eq("id", id)
    .single();
  if (error) throw error;
  const p = data as unknown as Product;
  p.variants.sort((a, b) => (a.shade_name ?? "").localeCompare(b.shade_name ?? "") || (a.size_value ?? 0) - (b.size_value ?? 0));
  return p;
}

/** Every store we track for this exact variant, cheapest in-stock first; stores without a price go last. */
export async function getVariantPrices(variantId: string): Promise<StorePrice[]> {
  const { data, error } = await supabase
    .from("variant_prices")
    .select("listing_id, store_id, store_name, source_type, url, affiliate_template, price, in_stock, checked_at, sort_order")
    .eq("variant_id", variantId);
  if (error) throw error;
  const rows = (data ?? []).map((r) => ({ ...r, price: num(r.price) })) as StorePrice[];
  const rank = (r: StorePrice) => (r.price != null && r.in_stock ? 0 : r.price != null ? 1 : 2);
  return rows.sort((a, b) => rank(a) - rank(b) || (a.price ?? 0) - (b.price ?? 0) || a.sort_order - b.sort_order);
}

export async function myWishlist(): Promise<WishItem[]> {
  const { data, error } = await supabase.rpc("my_wishlist", { p_install: await getInstallId() });
  if (error) throw error;
  return (data ?? []).map((w: WishItem) => ({ ...w, best_price: num(w.best_price), target_price: num(w.target_price) }));
}

export async function setWishlist(variantId: string, on: boolean) {
  const { error } = await supabase.rpc("set_wishlist", { p_install: await getInstallId(), p_variant: variantId, p_on: on });
  if (error) throw error;
}

export async function setAlert(variantId: string, target: number | null) {
  const { error } = await supabase.rpc("set_alert", { p_install: await getInstallId(), p_variant: variantId, p_target: target });
  if (error) throw error;
}

export function timeAgo(iso: string | null): string {
  if (!iso) return "not checked yet";
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `checked ${mins} min ago`;
  const hrs = Math.round(mins / 60);
  return hrs < 24 ? `checked ${hrs} h ago` : `checked ${Math.round(hrs / 24)} d ago`;
}
