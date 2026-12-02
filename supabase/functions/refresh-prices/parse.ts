// Reads the schema.org Product block that store pages publish for search engines.
// Nykaa and Purplle both embed one (checked Dec 2026). No page-specific selectors,
// so small layout changes on the store's side don't break us.

export type ParsedOffer = {
  name: string | null;
  price: number | null;
  mrp: number | null;
  inStock: boolean | null;
};

const LD_RE = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

function toNumber(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function isProduct(node: unknown): node is Record<string, unknown> {
  if (!node || typeof node !== "object") return false;
  const t = (node as Record<string, unknown>)["@type"];
  return t === "Product" || (Array.isArray(t) && t.includes("Product"));
}

function collectProducts(node: unknown, out: Record<string, unknown>[]) {
  if (Array.isArray(node)) {
    node.forEach((n) => collectProducts(n, out));
  } else if (node && typeof node === "object") {
    if (isProduct(node)) out.push(node as Record<string, unknown>);
    const graph = (node as Record<string, unknown>)["@graph"];
    if (graph) collectProducts(graph, out);
  }
}

function availabilityToBool(a: unknown): boolean | null {
  if (typeof a !== "string") return null;
  const s = a.toLowerCase();
  if (s.includes("instock") || s.includes("limitedavailability") || s.includes("onlineonly")) return true;
  if (s.includes("outofstock") || s.includes("soldout") || s.includes("discontinued")) return false;
  return null;
}

export function parseProductPage(html: string): ParsedOffer | null {
  const products: Record<string, unknown>[] = [];
  for (const m of html.matchAll(LD_RE)) {
    try {
      collectProducts(JSON.parse(m[1].trim()), products);
    } catch {
      // Some sites put several objects or stray characters in one block; skip it.
    }
  }
  if (products.length === 0) return null;
  const p = products[0];

  let offers = p["offers"] as unknown;
  if (Array.isArray(offers)) offers = offers[0];
  const o = (offers ?? {}) as Record<string, unknown>;

  const price = toNumber(o["price"]) ?? toNumber(o["lowPrice"]);
  const inStock = availabilityToBool(o["availability"]);
  // Purplle reports price 0 for sold-out items; treat that as "no price".
  return {
    name: typeof p["name"] === "string" ? (p["name"] as string).trim() : null,
    price: inStock === false && !price ? null : price,
    mrp: toNumber(o["highPrice"]),
    inStock,
  };
}

/** True when the fetched page is not the exact variant we mapped (e.g. a store redirected to another shade). */
export function isMismatch(fetchedName: string | null, expectText: string | null): boolean {
  if (!expectText) return false;
  if (!fetchedName) return true;
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ");
  return !norm(fetchedName).includes(norm(expectText));
}
