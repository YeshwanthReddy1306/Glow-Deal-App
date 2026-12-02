// Flipkart Affiliate API (official). Needs FLIPKART_AFFILIATE_ID and FLIPKART_AFFILIATE_TOKEN,
// generated at https://affiliate.flipkart.com/api/api-token after registering as an affiliate.
// external_id on the listing must be Flipkart's product id (pid), e.g. CNRFFRQNM2JDPJDA.
// NOTE: written from Flipkart's public API docs; not yet run against a live token.

import type { ParsedOffer } from "./parse.ts";

const BASE = "https://affiliate-api.flipkart.net/affiliate/1.0";

function headers() {
  const id = Deno.env.get("FLIPKART_AFFILIATE_ID");
  const token = Deno.env.get("FLIPKART_AFFILIATE_TOKEN");
  if (!id || !token) return null;
  return { "Fk-Affiliate-Id": id, "Fk-Affiliate-Token": token };
}

export function flipkartConfigured(): boolean {
  return headers() !== null;
}

type Amount = { amount?: number } | undefined;

export async function fetchFlipkart(pid: string): Promise<ParsedOffer & { productUrl: string | null }> {
  const h = headers();
  if (!h) throw new Error("flipkart_not_configured");
  const res = await fetch(`${BASE}/product.json?id=${encodeURIComponent(pid)}`, { headers: h });
  if (!res.ok) throw new Error(`flipkart_http_${res.status}`);
  const body = await res.json();
  const info = body?.productBaseInfoV1 ?? body?.products?.[0]?.productBaseInfoV1;
  if (!info) throw new Error("flipkart_no_product");
  const special = (info.flipkartSpecialPrice as Amount)?.amount;
  const selling = (info.flipkartSellingPrice as Amount)?.amount;
  const mrp = (info.maximumRetailPrice as Amount)?.amount ?? null;
  return {
    name: info.title ?? null,
    price: special ?? selling ?? null,
    mrp,
    inStock: typeof info.inStock === "boolean" ? info.inStock : null,
    // productUrl already carries our affiliate tracking id.
    productUrl: info.productUrl ?? null,
  };
}
